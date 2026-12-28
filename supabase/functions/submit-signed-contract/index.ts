import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.25.76";
import { decodeBase64 } from "jsr:@std/encoding@1/base64";

const BUCKET = "signed-contracts";
const DEFAULT_ADMIN_EMAIL = "admin@trntysales.com";
// Base64 length limits: about 10 MB of PDF and 1 MB of signature image.
const MAX_PDF_BASE64 = 14_000_000;
const MAX_SIGNATURE_BASE64 = 1_400_000;

const BodySchema = z.object({
  version_id: z.string().uuid(),
  signer_name: z.string().trim().min(2).max(120),
  signature_png_base64: z.string().min(1).max(MAX_SIGNATURE_BASE64),
  pdf_base64: z.string().min(1).max(MAX_PDF_BASE64),
  user_agent: z.string().optional(),
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string
  ));
}

/** Accepts plain base64 or a data URL and returns the base64 part. */
function stripDataUrl(value: string) {
  const comma = value.indexOf(",");
  return value.startsWith("data:") && comma !== -1 ? value.slice(comma + 1) : value;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser(
      authHeader.replace("Bearer ", ""),
    );
    const user = userData?.user;
    if (userError || !user) return json({ error: "Unauthorized" }, 401);

    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const { version_id, signer_name, signature_png_base64 } = parsed.data;
    const pdfBase64 = stripDataUrl(parsed.data.pdf_base64);
    const userAgent = (parsed.data.user_agent ?? req.headers.get("user-agent") ?? "").slice(0, 400) || null;
    const signerIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("cf-connecting-ip") || null;

    let pdfBytes: Uint8Array;
    try {
      pdfBytes = decodeBase64(pdfBase64);
    } catch {
      return json({ error: { pdf_base64: ["Not valid base64"] } }, 400);
    }
    // "%PDF" header: refuse anything that is not a PDF.
    if (pdfBytes.length < 5 || pdfBytes[0] !== 0x25 || pdfBytes[1] !== 0x50 || pdfBytes[2] !== 0x44 || pdfBytes[3] !== 0x46) {
      return json({ error: { pdf_base64: ["Not a PDF file"] } }, 400);
    }

    const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");

    // 1) The paperwork version must exist and be the active one.
    const { data: version, error: versionError } = await admin
      .from("rep_agreement_versions")
      .select("id, active")
      .eq("id", version_id)
      .maybeSingle();
    if (versionError) throw versionError;
    if (!version || !version.active) return json({ error: "This paperwork version is not active." }, 400);

    // 2) Save the PDF in the signer's own folder.
    const pdfStoragePath = `${user.id}/${version_id}-${Date.now()}.pdf`;
    const { error: uploadError } = await admin.storage
      .from(BUCKET)
      .upload(pdfStoragePath, pdfBytes, { contentType: "application/pdf", upsert: true });
    if (uploadError) throw uploadError;

    // 3) One row per person and version: a repeat signing updates that row.
    const acceptedAt = new Date().toISOString();
    const { data: acceptance, error: acceptanceError } = await admin
      .from("rep_agreement_acceptances")
      .upsert({
        user_id: user.id,
        version_id,
        typed_name: signer_name,
        user_agent: userAgent,
        signature_data_url: signature_png_base64,
        pdf_storage_path: pdfStoragePath,
        signer_ip: signerIp,
        accepted_at: acceptedAt,
        signed_email_status: null,
        signed_email_sent_at: null,
        signed_email_error: null,
      }, { onConflict: "user_id,version_id" })
      .select("id")
      .single();
    if (acceptanceError) throw acceptanceError;

    // 4-6) Email the signed PDF. A failure here never fails the signing.
    let emailStatus: "sent" | "failed" | "skipped" = "skipped";
    let emailError: string | null = null;
    try {
      const [{ data: profile }, { data: roles }, { data: setting }] = await Promise.all([
        admin.from("profiles").select("full_name, email").eq("user_id", user.id).maybeSingle(),
        admin.from("user_roles").select("role").eq("user_id", user.id),
        admin.from("app_settings").select("value").eq("key", "contract_admin_email").maybeSingle(),
      ]);
      const recipient = (Deno.env.get("CONTRACT_ADMIN_EMAIL") || setting?.value || DEFAULT_ADMIN_EMAIL).trim();
      const resendKey = Deno.env.get("RESEND_API_KEY");

      if (!resendKey) {
        emailError = "RESEND_API_KEY is not set";
      } else if (!recipient) {
        emailError = "No recipient email";
      } else {
        const role = (roles ?? []).map((r: { role: string }) => r.role).join(", ") || "none";
        const rows: [string, string][] = [
          ["Signer", signer_name],
          ["Profile name", profile?.full_name ?? ""],
          ["Email", profile?.email ?? user.email ?? ""],
          ["Role", role],
          ["Signed", acceptedAt],
          ["IP address", signerIp ?? "unknown"],
        ];
        const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#111">
<h2 style="margin:0 0 12px">Signed Rep Agreement</h2>
<table cellpadding="6" style="border-collapse:collapse">${
          rows.map(([k, v]) =>
            `<tr><td style="color:#666">${k}</td><td><strong>${escapeHtml(v)}</strong></td></tr>`
          ).join("")
        }</table>
<p style="margin:16px 0 0">The signed PDF is attached.</p></div>`;

        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { "Authorization": `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: Deno.env.get("RESEND_FROM_EMAIL") || "Trinity <onboarding@resend.dev>",
            to: [recipient],
            subject: `Signed Rep Agreement — ${signer_name}`,
            html,
            attachments: [{
              filename: `Trinity-Agreement-${signer_name.replace(/[^a-zA-Z0-9_-]+/g, "_")}.pdf`,
              content: pdfBase64,
            }],
          }),
        });
        if (response.ok) {
          emailStatus = "sent";
        } else {
          emailStatus = "failed";
          emailError = `[${response.status}] ${(await response.text()).slice(0, 500)}`;
          console.error("submit-signed-contract email failed", emailError);
        }
      }
    } catch (error) {
      emailStatus = "failed";
      emailError = error instanceof Error ? error.message : String(error);
      console.error("submit-signed-contract email error", emailError);
    }

    const { error: statusError } = await admin
      .from("rep_agreement_acceptances")
      .update({
        signed_email_status: emailStatus,
        signed_email_sent_at: emailStatus === "sent" ? new Date().toISOString() : null,
        signed_email_error: emailError,
      })
      .eq("id", acceptance.id);
    if (statusError) console.error("submit-signed-contract status save failed", statusError.message);

    return json({
      ok: true,
      acceptance_id: acceptance.id,
      pdf_storage_path: pdfStoragePath,
      email_status: emailStatus,
      email_error: emailError,
    });
  } catch (error) {
    console.error("submit-signed-contract failed", error);
    return json({ error: "Could not save the signed paperwork. Try again." }, 500);
  }
});
