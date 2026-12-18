import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    // Verify the caller is an admin or manager
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: authError } = await supabaseAdmin.auth.getUser(token);
    
    if (authError || !callerUser) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check if caller is admin or owner
    const { data: roleData } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", callerUser.id)
      .in("role", ["admin", "owner"]);

    if (!roleData || roleData.length === 0) {
      return new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }


    // Rate limit: max 10 account creations per 5 minutes
    const { data: allowed } = await supabaseAdmin.rpc("check_rate_limit", {
      p_key: `admin_create_user_${callerUser.id}`,
      p_max_attempts: 10,
      p_window_seconds: 300,
    });
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Rate limit exceeded. Try again in a few minutes." }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { 
      email, 
      password = "summit2026", 
      full_name, 
      phone, 
      role = "rookie", 
      team_id, 
      direct_manager, 
      manager_user_id,
      status = "active",
      send_welcome = true,
    } = body;


    if (!email || !full_name) {
      return new Response(JSON.stringify({ error: "Email and full name are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if profile already exists with this email
    const { data: existingProfile } = await supabaseAdmin
      .from("profiles")
      .select("id, user_id, email")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (existingProfile) {
      return new Response(JSON.stringify({ error: "A member with this email already exists" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check for orphaned auth user (profile deleted but auth record remains).
    // Paginate — the project has hundreds of auth users, so a single page misses matches.
    let orphanedAuthUser: { id: string; email?: string | null } | undefined;
    for (let page = 1; page <= 40; page++) {
      const { data: authList, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage: 200,
      });
      if (listErr) {
        console.error("listUsers failed:", listErr.message);
        break;
      }
      const users = authList?.users ?? [];
      orphanedAuthUser = users.find((u) => u.email?.toLowerCase() === normalizedEmail);
      if (orphanedAuthUser || users.length < 200) break;
    }


    if (orphanedAuthUser) {
      console.log(`Found orphaned auth user ${orphanedAuthUser.id} for ${normalizedEmail}, deleting...`);
      // Clean up any remaining data for this orphaned user
      const orphanId = orphanedAuthUser.id;
      await supabaseAdmin.from("user_roles").delete().eq("user_id", orphanId);
      await supabaseAdmin.from("bootcamp_progress").delete().eq("user_id", orphanId);
      await supabaseAdmin.from("daily_login_streaks").delete().eq("user_id", orphanId);
      await supabaseAdmin.from("leaderboard_points").delete().eq("user_id", orphanId);
      await supabaseAdmin.from("notification_preferences").delete().eq("user_id", orphanId);
      await supabaseAdmin.from("signup_logs").delete().eq("user_id", orphanId);
      await supabaseAdmin.from("downline_edges").delete().eq("parent_user_id", orphanId);
      await supabaseAdmin.from("downline_edges").delete().eq("child_user_id", orphanId);
      const { error: delOrphanErr } = await supabaseAdmin.auth.admin.deleteUser(orphanId);
      if (delOrphanErr) {
        console.error("Failed to delete orphaned auth user:", delOrphanErr.message);
        return new Response(JSON.stringify({ error: `Failed to clean up previous account: ${delOrphanErr.message}` }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      console.log(`Orphaned auth user ${orphanId} deleted successfully`);
    }

    // Accounts are invite-only. Staff tools write a server-only signup pass first.
    await supabaseAdmin.from("signup_passes").upsert({
      email: String(normalizedEmail).trim().toLowerCase(),
      source: "staff",
      invite_id: null,
      created_at: new Date().toISOString(),
    });

    // Create the auth user
    const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: { 
        full_name,
        phone: phone || undefined,
        direct_manager: direct_manager || undefined,
        selected_role: role,
        approved: true,
      }
    });

    if (createError) {
      return new Response(JSON.stringify({ error: createError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // The handle_new_user trigger creates the profile and a default rookie role.
    // Now update the profile with additional fields.
    const { error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({
        phone: phone || null,
        team_id: team_id || null,
        direct_manager: direct_manager || null,
        manager_id: manager_user_id || null,
        status: status,
        approved: true,
      })
      .eq("user_id", newUser.user.id);

    if (updateError) {
      console.error("Profile update error:", updateError);
    }

    // Without the edge the new person is missing from their manager's downline
    // views (quiet reps, stacks board, pulse), so record it alongside manager_id.
    if (manager_user_id) {
      const { error: edgeError } = await supabaseAdmin
        .from("downline_edges")
        .insert({
          parent_user_id: manager_user_id,
          child_user_id: newUser.user.id,
          edge_type: "manages",
        });
      if (edgeError) console.error("Downline edge error:", edgeError);
    }


    // Apply the requested role. The signup trigger only ever writes 'rookie',
    // so without this a new manager or admin would land as a rookie.
    if (role && role !== "rookie") {
      const { error: roleInsertError } = await supabaseAdmin
        .from("user_roles")
        .insert({ user_id: newUser.user.id, role });
      if (roleInsertError) {
        console.error("Role insert error:", roleInsertError);
      } else {
        await supabaseAdmin
          .from("user_roles")
          .delete()
          .eq("user_id", newUser.user.id)
          .eq("role", "rookie");
      }
    }


    // Initialize bootcamp progress (locked by default)
    const { error: bootcampError } = await supabaseAdmin
      .from("bootcamp_progress")
      .insert({
        user_id: newUser.user.id,
        phase_1_complete: false,
        phase_2_complete: false,
        phase_3_complete: false,
        bootcamp_completed: false,
      });

    if (bootcampError) {
      console.error("Bootcamp progress init error:", bootcampError);
    }

    // Send welcome/invite email if requested
    if (send_welcome) {
      try {
        const resendKey = Deno.env.get("RESEND_API_KEY");
        if (resendKey) {
          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${resendKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: Deno.env.get("RESEND_FROM_EMAIL") || "Trinity <onboarding@resend.dev>",
              to: [normalizedEmail],
              subject: "Welcome to Trinity. Your account is ready",
              html: `
                <h2>Welcome to Trinity, ${full_name}!</h2>
                <p>Your account has been created. Here are your login details:</p>
                <p><strong>Email:</strong> ${normalizedEmail}</p>
                <p><strong>Temporary Password:</strong> ${password}</p>
                <p>Please log in and change your password immediately.</p>
                <p><a href="https://summitmktg.lovable.app/login">Log in to Trinity</a></p>
              `,
            }),
          });
        }
      } catch (emailErr) {
        console.error("Welcome email failed:", emailErr);
        // Don't fail the whole operation if email fails
      }
    }

    return new Response(JSON.stringify({ 
      success: true, 
      message: `${full_name} added successfully`,
      user_id: newUser.user.id,
    }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
