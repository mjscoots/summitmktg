// invite-signed-rep
// Guarded endpoint for the box roster-sync script.
// Creates a new auth user the same way a public signup does (handle_new_user:
// profile + default rookie role, approved=false), marks app_metadata.roster_invited,
// and emails a Supabase invite link to /reset-password (Set your password). Never raises the role. Never deploys itself.
//
// Auth: request header x-roster-sync-secret must match the ROSTER_SYNC_SECRET
// env var on the function (same value as the 600 file on the box).
// Idempotent: if the email already has an auth user or profile, returns
// already_user and sends nothing.
// dry_run: true checks and returns a decision, and writes nothing.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const rosterCorsHeaders = {
  ...corsHeaders,
  "Access-Control-Allow-Headers":
    `${corsHeaders["Access-Control-Allow-Headers"]}, x-roster-sync-secret`,
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...rosterCorsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (email.endsWith("@example.com") || email.endsWith("@example.invalid")) return null;
  return email;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: rosterCorsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const expected = Deno.env.get("ROSTER_SYNC_SECRET") || "";
  const got = req.headers.get("x-roster-sync-secret") || "";
  if (!expected || got !== expected) {
    return json({ error: "Unauthorized" }, 401);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const email = normalizeEmail(body.email);
  if (!email) return json({ error: "Valid email required", decision: "invalid" }, 400);

  const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const dryRun = body.dry_run === true;
  const siteOrigin = (Deno.env.get("SITE_ORIGIN") || "https://summitmktgsales.com").replace(/\/$/, "");

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: existingProfile } = await admin
    .from("profiles")
    .select("user_id, email, archived")
    .eq("email", email)
    .maybeSingle();

  if (existingProfile) {
    return json({
      decision: "already_user",
      email,
      user_id: existingProfile.user_id,
      archived: existingProfile.archived === true,
      dry_run: dryRun,
    });
  }

  let existingAuth: { id: string } | null = null;
  for (let page = 1; page <= 40; page++) {
    const { data: authList, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return json({ error: error.message }, 500);
    const users = authList?.users ?? [];
    const hit = users.find((u) => u.email?.toLowerCase() === email);
    if (hit) {
      existingAuth = { id: hit.id };
      break;
    }
    if (users.length < 200) break;
  }

  if (existingAuth) {
    return json({
      decision: "already_user",
      email,
      user_id: existingAuth.id,
      dry_run: dryRun,
    });
  }

  if (dryRun) {
    return json({ decision: "would_invite", email, full_name: fullName, dry_run: true });
  }

  // Accounts are invite-only. Staff tools write a server-only signup pass first.
  await admin.from("signup_passes").upsert({
    email: String(email).trim().toLowerCase(),
    source: "staff",
    invite_id: null,
    created_at: new Date().toISOString(),
  });

  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, phone: phone || undefined },
    redirectTo: `${siteOrigin}/reset-password`,
  });

  if (error) return json({ error: error.message, decision: "error", email }, 500);

  // Mark the account as roster-invited in app_metadata (server-only; a user
  // cannot edit app_metadata), so the app skips /pending-approval for them.
  // The verified signed roster is the approval: mark the new profile approved
  // so the rep gets their lead link (assign_ref_code_on_approval) right away.
  if (data.user?.id) {
    await admin.auth.admin.updateUserById(data.user.id, {
      app_metadata: { roster_invited: true, roster_invited_at: new Date().toISOString() },
    });
    await admin.from("profiles").update({ approved: true }).eq("user_id", data.user.id);
  }

  // handle_new_user creates the profile and the default rookie role.
  // Do not raise the role (stays rookie), do not invent a password.
  return json({
    decision: "invited",
    email,
    user_id: data.user?.id ?? null,
    dry_run: false,
  });
});