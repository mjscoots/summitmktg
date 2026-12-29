import { CHAPTER_PASS_SCORE, PITCH_CHAPTERS } from '@/lib/pitchChapters';

export interface ChapterCheckRow {
  user_id: string;
  chapter: number;
  score: number;
  passed?: boolean | null;
  missed: string[] | null;
  created_at: string;
}

export interface StuckSummary {
  /** Title of the first section whose latest video check has not passed, or "Complete". */
  section: string;
  complete: boolean;
  /** Video checks recorded on that section. */
  attempts: number;
  /** Score of the newest attempt on that section, or null when there is none. */
  lastScore: number | null;
  /** What the newest attempt on that section missed. */
  missed: string[];
}

/**
 * Where a first-year rep is stuck in Learn Your Pitch, from their own video checks.
 * Read only: it reports what the grader recorded and changes nothing. The pass rule is
 * the app's: only the newest attempt on a section counts, at the pass mark.
 */
export function stuckSummary(rows: ReadonlyArray<Omit<ChapterCheckRow, 'user_id'>>): StuckSummary {
  const newestFirst = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const current = PITCH_CHAPTERS.find((chapter) => {
    const latest = newestFirst.find((row) => row.chapter === chapter.number);
    return !latest || latest.score < CHAPTER_PASS_SCORE;
  });
  if (!current) return { section: 'Complete', complete: true, attempts: 0, lastScore: null, missed: [] };
  const attempts = newestFirst.filter((row) => row.chapter === current.number);
  const latest = attempts[0];
  return {
    section: current.title,
    complete: false,
    attempts: attempts.length,
    lastScore: latest ? latest.score : null,
    missed: latest ? (latest.missed ?? []).map((item) => item.trim()).filter(Boolean) : [],
  };
}

export function stuckByUser(rows: ReadonlyArray<ChapterCheckRow>, userIds: ReadonlyArray<string>): Map<string, StuckSummary> {
  const grouped = new Map<string, ChapterCheckRow[]>(userIds.map((id) => [id, []]));
  for (const row of rows) grouped.get(row.user_id)?.push(row);
  return new Map([...grouped].map(([id, list]) => [id, stuckSummary(list)]));
}
