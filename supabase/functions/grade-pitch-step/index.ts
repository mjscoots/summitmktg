import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.25.76";

const MODEL = "google/gemini-2.5-flash";
const DAILY_ATTEMPT_LIMIT = 20;

const BodySchema = z.object({
  step_id: z.string().uuid(),
  storage_path: z.string().min(1).max(1024).refine((path) => !path.includes("..") && !path.includes("\\")),
  media_kind: z.enum(["audio", "video"]),
  duration_seconds: z.number().int().min(1).max(180),
});

const GradeSchema = z.object({
  transcript: z.string().max(50000),
  score: z.number().int().min(0).max(100),
  missed: z.array(z.string().max(1000)).max(30),
  feedback: z.array(z.string().max(1000)).min(2).max(4),
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function base64FromBuffer(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 32768;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(token);
    const userId = claimsData?.claims?.sub;
    if (claimsError || !userId) return json({ error: "Unauthorized" }, 401);

    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Invalid grading request" }, 400);
    const input = parsed.data;
    if (!input.storage_path.startsWith(`${userId}/`)) {
      return json({ error: "You can only grade your own recording" }, 403);
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { data: step, error: stepError } = await admin
      .from("pitch_steps")
      .select("id, title, script_md, coaching_md, pass_score")
      .eq("id", input.step_id)
      .eq("is_active", true)
      .eq("is_gated", true)
      .maybeSingle();
    if (stepError || !step) return json({ error: "Pitch step not found" }, 404);
    if (!step.script_md?.trim()) return json({ error: "This pitch step is not ready for grading" }, 400);

    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const { count, error: countError } = await admin
      .from("pitch_step_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", startOfDay.toISOString());
    if (countError) return json({ error: "AI grading is unavailable right now. Your recording was not passed." }, 500);
    if ((count ?? 0) >= DAILY_ATTEMPT_LIMIT) {
      return json({ error: "You have reached 20 graded attempts today. Try again tomorrow." }, 429);
    }

    const { data: audioFile, error: downloadError } = await admin.storage
      .from("pitch-practice")
      .download(input.storage_path);
    if (downloadError || !audioFile) return json({ error: "The recording could not be read. Upload it again." }, 400);

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) return json({ error: "AI grading is not configured" }, 500);

    const gatewayResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: "system",
            content: "You grade door-to-door pest control pitch practice. Transcribe the recording and return only the required grading tool call. Score from 0 to 100 on how closely the rep follows the script's key lines, order and meaning. Exact words are not required, but key lines, questions and the close must be present. Delivery confidence counts a little. List key lines that were missed and give 2 to 4 short, direct coaching notes. Never invent words that were not said.",
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `The rep is saying this pitch step back from memory.\n\nStep: ${step.title}\n\nScript:\n${step.script_md}\n\nWhat to hit:\n${step.coaching_md ?? "No extra coaching notes."}`,
              },
              {
                type: "input_audio",
                input_audio: {
                  data: base64FromBuffer(await audioFile.arrayBuffer()),
                  format: "wav",
                },
              },
            ],
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "submit_pitch_grade",
              description: "Return the transcript and pitch practice grade",
              parameters: {
                type: "object",
                properties: {
                  transcript: { type: "string" },
                  score: { type: "integer", minimum: 0, maximum: 100 },
                  missed: { type: "array", items: { type: "string" } },
                  feedback: { type: "array", minItems: 2, maxItems: 4, items: { type: "string" } },
                },
                required: ["transcript", "score", "missed", "feedback"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "submit_pitch_grade" } },
      }),
    });

    if (!gatewayResponse.ok) {
      if (gatewayResponse.status === 402 || gatewayResponse.status === 429) {
        return json({ error: "AI grading is busy, try again in a minute" }, 429);
      }
      console.error("Pitch grading gateway error:", gatewayResponse.status);
      return json({ error: "AI grading is unavailable right now. Your recording was not passed." }, 500);
    }

    const gatewayData = await gatewayResponse.json();
    const toolCall = gatewayData.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.name !== "submit_pitch_grade") {
      return json({ error: "AI grading returned an invalid response. Your recording was not passed." }, 502);
    }

    let gradeInput: unknown;
    try {
      gradeInput = JSON.parse(toolCall.function.arguments);
    } catch {
      return json({ error: "AI grading returned an invalid response. Your recording was not passed." }, 502);
    }
    const grade = GradeSchema.safeParse(gradeInput);
    if (!grade.success) {
      return json({ error: "AI grading returned an invalid response. Your recording was not passed." }, 502);
    }

    const passed = grade.data.score >= step.pass_score;
    const { error: insertError } = await admin.from("pitch_step_attempts").insert({
      user_id: userId,
      step_id: step.id,
      storage_path: input.storage_path,
      media_kind: input.media_kind,
      duration_seconds: input.duration_seconds,
      transcript: grade.data.transcript,
      score: grade.data.score,
      passed,
      feedback: grade.data.feedback.join("\n"),
      missed: grade.data.missed,
      model: MODEL,
    });
    if (insertError) {
      console.error("Pitch attempt insert error:", insertError.message);
      return json({ error: "The grade could not be saved. Your recording was not passed." }, 500);
    }

    return json({
      passed,
      score: grade.data.score,
      feedback: grade.data.feedback,
      missed: grade.data.missed,
    });
  } catch (error) {
    console.error("grade-pitch-step error:", error instanceof Error ? error.message : "Unknown error");
    return json({ error: "AI grading is unavailable right now. Your recording was not passed." }, 500);
  }
});
