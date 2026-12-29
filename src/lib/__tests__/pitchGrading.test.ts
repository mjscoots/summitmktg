import { describe, expect, it } from 'bun:test';
import { EXACT_LINES, NARRATION_LINE, NO_PERSON_LINE, PASS_SCORE, finalizeGrade, type RawGrade } from '../../../supabase/functions/grade-pitch-chapter/grading';
import { CHAPTER_PASS_SCORE, PITCH_FORK_QUESTION } from '@/lib/pitchChapters';

const grade = (over: Partial<RawGrade>): RawGrade => ({
  score: 80, person_visible: true, narrated_customer_or_stage_directions: false, missed: [], feedback: [], delivery_notes: [], ...over,
});

describe('how a chapter video check is passed', () => {
  it('the pass mark stays 75, the same on both sides', () => {
    expect(PASS_SCORE).toBe(75);
    expect(CHAPTER_PASS_SCORE).toBe(75);
  });

  it('nothing missed always passes at 75 or more: delivery coaching never pulls it under', () => {
    const result = finalizeGrade(grade({ score: 52, delivery_notes: ['Look at the camera more.', 'Fewer filler words.', 'Stand still.'] }));
    expect(result.passed).toBe(true);
    expect(result.score).toBe(75);
    expect(result.feedback).toEqual(['You delivered every beat of this section in order.', 'Look at the camera more.', 'Fewer filler words.']);
    expect(finalizeGrade(grade({ score: 93 })).score).toBe(93);
  });

  it('with something missed the score decides, and what was missed comes before the delivery notes', () => {
    const failed = finalizeGrade(grade({ score: 60, missed: ['The close'], feedback: ['You skipped the close.'], delivery_notes: ['Good energy.'] }));
    expect(failed.passed).toBe(false);
    expect(failed.score).toBe(60);
    expect(failed.feedback).toEqual(['You skipped the close.', 'Good energy.']);
    expect(finalizeGrade(grade({ score: 75, missed: ['A small beat'] })).passed).toBe(true);
    expect(finalizeGrade(grade({ score: 74, missed: ['A small beat'] })).feedback[0]).toBe('Missed: A small beat');
  });

  it('no person on camera fails with a cap of 40 and says so first', () => {
    const result = finalizeGrade(grade({ score: 95, person_visible: false, delivery_notes: ['Speak up.'] }));
    expect(result.passed).toBe(false);
    expect(result.score).toBe(40);
    expect(result.feedback).toEqual([NO_PERSON_LINE, 'Speak up.']);
    expect(finalizeGrade(grade({ score: 20, person_visible: false })).score).toBe(20);
  });

  it('reading customer lines or stage directions out loud fails and says so first', () => {
    const result = finalizeGrade(grade({ score: 90, narrated_customer_or_stage_directions: true, missed: ['The close'], feedback: ['You skipped the close.'] }));
    expect(result.passed).toBe(false);
    expect(result.score).toBe(65);
    expect(result.feedback).toEqual([NARRATION_LINE, 'You skipped the close.']);
    expect(finalizeGrade(grade({ score: 90, narrated_customer_or_stage_directions: true })).feedback).toEqual([NARRATION_LINE]);
  });

  it('feedback is never more than four lines and keeps the delivery notes', () => {
    const result = finalizeGrade(grade({
      score: 50, person_visible: false, missed: ['a', 'b', 'c'], feedback: ['one', 'two', 'three', 'four'], delivery_notes: ['d1', 'd2', 'd3'],
    }));
    expect(result.feedback).toEqual([NO_PERSON_LINE, 'one', 'd1', 'd2']);
  });

  it('the three exact lines are the owner\'s wording, on chapters 1, 3 and 4 only', () => {
    expect(Object.keys(EXACT_LINES)).toEqual(['1', '3', '4']);
    expect(EXACT_LINES[1]).toBe(PITCH_FORK_QUESTION);
    expect(EXACT_LINES[3]).toBe("Perfect, that's exactly why I'm here.");
    expect(EXACT_LINES[4]).toBe("I know for most the neighbors they were using Terminix or Orkin, who did you guys end up with? Oh you'll love that I stopped by! I've had about a dozen neighbors switch from [company]. Now it's not that anybody's unhappy with [company], I'm sure you would've fired them by now. Just as a smaller shop, we gotta do a lot more to compete.");
  });
});
