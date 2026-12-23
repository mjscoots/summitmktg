import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.25.76";
import { encodeBase64 } from "jsr:@std/encoding@1/base64";

// google/gemini-2.5-flash is retired on the gateway; this is the current Gemini Flash model that accepts video input.
const MODEL = "google/gemini-3.8-flash";
const PASS_SCORE = 75;
const DAILY_CHECK_LIMIT = 10;
const MAX_VIDEO_BYTES = 20 * 1024 * 1024;
const UNAVAILABLE = "AI grading is unavailable right now. Your video was not passed.";
const INVALID_GRADE = "AI grading returned an invalid response. Your video was not passed.";

// Same seven chapters as PITCH_CHAPTERS in src/lib/pitchChapters.ts. Unlisted active steps belong to chapter 7.
// Chapter 2 is The Roadmap: no parts and no video check.
const ROADMAP_CHAPTER = 2;
const PITCH_CHAPTERS: { title: string; keys: string[] }[] = [
  { title: "Intro", keys: ["intro"] },
  { title: "The Roadmap", keys: [] },
  { title: "DIY / Fresh Path", keys: ["fresh-thesis", "fresh-discovery", "fresh-service"] },
  { title: "Switchover Path", keys: ["switch-thesis", "switch-discovery", "switch-differences"] },
  { title: "Price Sheet and Close", keys: ["fresh-pricing", "fresh-price-sheet", "switch-pricing", "switch-price-sheet", "close"] },
  { title: "Backyard", keys: ["yes-address-close", "acknowledge", "move", "backyard-rapport", "hot-buttons", "build-value", "urgency", "price-drop", "reclose"] },
  { title: "Objections & New Closes", keys: ["objections", "new-closes"] },
];

const SYSTEM_PROMPT = "You are a door-to-door pest control sales trainer grading a rep's end-of-chapter video. Watch the whole video: picture and sound. The rep delivers the whole chapter to camera, as if at the door. Grade on meaning and context, not exact wording. PRIMARY (about 60 points): the rep hits every part of this chapter cleanly in context and in a sensible order. For the Intro chapter the 4 core parts are: 1) Greeting, 2) Social proof (neighbors), 3) Mentioning bugs / pest control, 4) Close. For other chapters, the parts are the parts listed below, judged the same way. Do NOT penalize wording differences that do not change the meaning: different neighbor names or how many neighbors are named (for example 'John, Sally' instead of 'John, Sally, and Peter'), a different list of bugs (for example 'ants, spiders, wasps' instead of 'webs up in the peaks and a couple ants around the foundation'), dropped filler phrases, or natural paraphrasing. A part counts as hit when its meaning is delivered. SECONDARY (about 40 points): the rep is on camera, good energy, speaking clearly (not mumbling), and good eye contact with the camera (not looking away). Score 0-100. Hard cap: no person visible on camera at any point, max 40. In 'missed', list only parts or key ideas that are missing entirely; never list a script line as missed just because it was worded differently. Feedback: 2-4 short, specific, encouraging coaching notes tied to what you saw and heard, focused on the parts and the delivery checks. Never invent words that were not said.";

const BodySchema = z.object({
  chapter: z.number().int().min(1).max(7),
  storage_path: z.string().min(1).max(1024).refine((path) => !path.includes("..") && !path.includes("\\")),
  duration_seconds: z.number().int().min(5).max(300),
});

const GradeSchema = z.object({
  transcript: z.string().max(50000),
  score: z.number().int().min(0).max(100),
  missed: z.array(z.string().max(1000)).max(40),
  feedback: z.array(z.string().max(1000)).min(2).max(4),
  visual_notes: z.string().max(2000),
});

interface StepRow {
  id: string;
  step_key: string;
  title: string;
  script_md: string | null;
  coaching_md: string | null;
  is_gated: boolean;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function chapterSteps(steps: StepRow[], chapter: number): StepRow[] {
  const keys = PITCH_CHAPTERS[chapter - 1].keys;
  const picked = keys
    .map((key) => steps.find((step) => step.step_key === key))
    .filter((step): step is StepRow => Boolean(step));
  if (chapter === PITCH_CHAPTERS.length) {
    const listed = new Set(PITCH_CHAPTERS.flatMap((item) => item.keys));
    picked.push(...steps.filter((step) => !listed.has(step.step_key)));
  }
  return picked;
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
    if (input.chapter === ROADMAP_CHAPTER) return json({ error: "The Roadmap does not have a video check." }, 400);
    if (!input.storage_path.startsWith(`${userId}/chapter-${input.chapter}/`)) {
      return json({ error: "You can only grade your own chapter video" }, 403);
    }
    const lowerPath = input.storage_path.toLowerCase();
    const mimeType = lowerPath.endsWith(".mp4") ? "video/mp4" : lowerPath.endsWith(".webm") ? "video/webm" : null;
    if (!mimeType) return json({ error: "Only MP4 or WebM video can be graded. Record it again." }, 400);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const { count, error: countError } = await admin
      .from("pitch_chapter_checks")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", startOfDay.toISOString());
    if (countError) return json({ error: UNAVAILABLE }, 500);
    if ((count ?? 0) >= DAILY_CHECK_LIMIT) {
      return json({ error: "You have reached 10 chapter checks today. Try again tomorrow." }, 429);
    }

    const { data: stepRows, error: stepsError } = await admin
      .from("pitch_steps")
      .select("id, step_key, title, script_md, coaching_md, is_gated")
      .eq("vertical", "Pest")
      .eq("is_active", true)
      .order("display_order");
    if (stepsError) return json({ error: UNAVAILABLE }, 500);
    const parts = chapterSteps((stepRows ?? []) as StepRow[], input.chapter);
    if (parts.length === 0 || !parts.some((step) => step.script_md?.trim())) {
      return json({ error: "This chapter is not ready for grading" }, 400);
    }

    // Same tier rule as public.is_manager_tier and the app's leader bypass.
    const { data: leaderRoles, error: rolesError } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .in("role", ["manager", "president", "admin", "owner"])
      .limit(1);
    if (rolesError) return json({ error: UNAVAILABLE }, 500);
    const bypass = (leaderRoles ?? []).length > 0;

    // Parts are read only, so the gate is the chapter order: chapter N needs the latest
    // video check of the chapter before it at the pass mark. Chapter 1 is open to everyone,
    // and The Roadmap has no check, so Chapter 3 follows Chapter 1.
    if (!bypass && input.chapter > 1) {
      const prevChapter = input.chapter === 3 ? 1 : input.chapter - 1;
      const { data: previousRows, error: previousError } = await admin
        .from("pitch_chapter_checks")
        .select("score")
        .eq("user_id", userId)
        .eq("chapter", prevChapter)
        .order("created_at", { ascending: false })
        .limit(1);
      if (previousError) return json({ error: UNAVAILABLE }, 500);
      const previousScore = previousRows?.[0]?.score;
      if (typeof previousScore !== "number" || previousScore < PASS_SCORE) {
        return json({ error: `Pass the Chapter ${prevChapter} video check first.` }, 403);
      }
    }

    const { data: videoFile, error: downloadError } = await admin.storage
      .from("pitch-practice")
      .download(input.storage_path);
    if (downloadError || !videoFile) return json({ error: "The video could not be read. Upload it again." }, 400);
    if (videoFile.size > MAX_VIDEO_BYTES) {
      return json({ error: "That video is over 20 MB. Record a shorter take and try again." }, 400);
    }
    if (videoFile.size === 0) return json({ error: "The video could not be read. Upload it again." }, 400);

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) return json({ error: "AI grading is not configured" }, 500);

    const chapterTitle = PITCH_CHAPTERS[input.chapter - 1].title;
    const partsText = parts
      .map((step, index) =>
        `Part ${index + 1}: ${step.title}\n\nScript:\n${step.script_md?.trim() || "No script for this part."}\n\nCoaching notes:\n${step.coaching_md?.trim() || "No extra coaching notes."}`)
      .join("\n\n---\n\n");
    const videoBase64 = encodeBase64(new Uint8Array(await videoFile.arrayBuffer()));

    const gatewayResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `The attached video is the rep's end-of-chapter check. Return only the required grading tool call.\n\nChapter ${input.chapter}: ${chapterTitle}\n\nThe parts of this chapter, in order:\n\n${partsText}`,
              },
              {
                type: "video_url",
                video_url: { url: `data:${mimeType};base64,${videoBase64}` },
              },
            ],
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "submit_chapter_grade",
              description: "Return the transcript and the end-of-chapter video grade",
              parameters: {
                type: "object",
                properties: {
                  transcript: { type: "string" },
                  score: { type: "integer", minimum: 0, maximum: 100 },
                  missed: { type: "array", items: { type: "string" } },
                  feedback: { type: "array", minItems: 2, maxItems: 4, items: { type: "string" } },
                  visual_notes: { type: "string", description: "What was seen on camera" },
                },
                required: ["transcript", "score", "missed", "feedback", "visual_notes"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "submit_chapter_grade" } },
      }),
    });

    if (!gatewayResponse.ok) {
      if (gatewayResponse.status === 402 || gatewayResponse.status === 429) {
        return json({ error: "AI grading is busy, try again in a minute" }, 429);
      }
      console.error("Chapter grading gateway error:", gatewayResponse.status);
      return json({ error: UNAVAILABLE }, 500);
    }

    const gatewayData = await gatewayResponse.json();
    const toolCall = gatewayData.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.name !== "submit_chapter_grade") return json({ error: INVALID_GRADE }, 502);

    let gradeInput: unknown;
    try {
      gradeInput = JSON.parse(toolCall.function.arguments);
    } catch {
      return json({ error: INVALID_GRADE }, 502);
    }
    const grade = GradeSchema.safeParse(gradeInput);
    if (!grade.success) return json({ error: INVALID_GRADE }, 502);

    const passed = grade.data.score >= PASS_SCORE;
    const visualNotes = grade.data.visual_notes.trim();
    const feedback = visualNotes ? [...grade.data.feedback, `On camera: ${visualNotes}`] : grade.data.feedback;
    const { error: insertError } = await admin.from("pitch_chapter_checks").insert({
      user_id: userId,
      chapter: input.chapter,
      score: grade.data.score,
      passed,
      feedback,
      missed: grade.data.missed,
      transcript: grade.data.transcript,
      storage_path: input.storage_path,
      duration_seconds: input.duration_seconds,
      model: MODEL,
      is_test: false,
    });
    if (insertError) {
      console.error("Chapter check insert error:", insertError.message);
      return json({ error: "The grade could not be saved. Your video was not passed." }, 500);
    }

    return json({
      passed,
      score: grade.data.score,
      pass_score: PASS_SCORE,
      feedback,
      missed: grade.data.missed,
    });
  } catch (error) {
    console.error("grade-pitch-chapter error:", error instanceof Error ? error.message : "Unknown error");
    return json({ error: UNAVAILABLE }, 500);
  }
});
