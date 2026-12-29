// The pass rules for a chapter video check. Pure, so they can be tested without the model.
export const PASS_SCORE = 75;
export const NO_PERSON_CAP = 40;
export const NARRATION_CAP = 65;
export const MAX_FEEDBACK_LINES = 4;
export const MAX_DELIVERY_NOTES = 2;

export const NO_PERSON_LINE = "No person was visible on camera, so this video cannot pass. Record again with yourself in frame.";
export const NARRATION_LINE = "You read customer lines or stage directions out loud, so this video cannot pass. Say only your own lines, as if you were at the door.";
export const ALL_BEATS_LINE = "You delivered every beat of this section in order.";

/**
 * The lines a rep must say as written, by stored chapter number.
 * They are the owner's own wording, copied here for the grader only.
 */
export const EXACT_LINES: Record<number, string> = {
  1: "Do you guys have someone, or not yet?",
  3: "Perfect, that's exactly why I'm here.",
  4: "I know for most the neighbors they were using Terminix or Orkin, who did you guys end up with? Oh you'll love that I stopped by! I've had about a dozen neighbors switch from [company]. Now it's not that anybody's unhappy with [company], I'm sure you would've fired them by now. Just as a smaller shop, we gotta do a lot more to compete.",
};

export interface RawGrade {
  score: number;
  person_visible: boolean;
  narrated_customer_or_stage_directions: boolean;
  missed: string[];
  /** What was missed, in the model's words. */
  feedback: string[];
  /** Coaching on delivery only. Never changes the score. */
  delivery_notes: string[];
}

export interface FinalGrade {
  score: number;
  passed: boolean;
  feedback: string[];
  missed: string[];
}

const clean = (lines: string[]) => lines.map((line) => line.trim()).filter(Boolean);

/**
 * Content decides the pass. Delivery is coaching only and can never pull a content-complete
 * attempt under the pass mark. Feedback leads with what was missed (or why the video
 * cannot pass), then one or two delivery notes, four lines at most.
 */
export function finalizeGrade(raw: RawGrade): FinalGrade {
  const missed = clean(raw.missed);
  const delivery = clean(raw.delivery_notes).slice(0, MAX_DELIVERY_NOTES);
  let content = clean(raw.feedback);
  let score = raw.score;
  let passed: boolean;
  let reason: string | null = null;

  if (!raw.person_visible) {
    score = Math.min(score, NO_PERSON_CAP);
    passed = false;
    reason = NO_PERSON_LINE;
  } else if (raw.narrated_customer_or_stage_directions) {
    score = Math.min(score, NARRATION_CAP);
    passed = false;
    reason = NARRATION_LINE;
  } else if (missed.length === 0) {
    score = Math.max(score, PASS_SCORE);
    passed = true;
    content = [ALL_BEATS_LINE];
  } else {
    passed = score >= PASS_SCORE;
  }

  // The fail reason stands alone when nothing was missed; otherwise the missed lines follow it.
  if (reason && missed.length === 0) content = [];
  else if (missed.length > 0 && content.length === 0) content = missed.map((item) => `Missed: ${item}`);
  const lead = [...(reason ? [reason] : []), ...content].slice(0, MAX_FEEDBACK_LINES - delivery.length);
  return { score, passed, feedback: [...lead, ...delivery].slice(0, MAX_FEEDBACK_LINES), missed };
}
