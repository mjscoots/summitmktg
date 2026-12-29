import { Check, Lock } from 'lucide-react';
import type { PitchStep } from '@/hooks/usePitchTrack';
import { PitchScript } from '@/components/training/PitchScript';
import { PITCH_PATH_STYLES, chapterComplete, getPitchStepPath, type LatestChapterChecks, type PitchChapter } from '@/lib/pitchChapters';
import { cn } from '@/lib/utils';

export const FULL_SCRIPT_LOCKED_LINE = 'Finish the next chapter to unlock this part.';

/**
 * Stands in for a script the reader has not unlocked. Only the length of each word and the
 * line breaks are read from the script: every character that is not white space becomes an
 * "x", so no real word, letter, number or punctuation mark of the script is ever returned.
 */
export function redactScriptByLength(scriptMd: string): string {
  return scriptMd
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.split(/\s+/).filter(Boolean).map((word) => 'x'.repeat(Array.from(word).length)).join(' '))
    .join('\n');
}

interface FullPitchScriptViewProps {
  chapters: PitchChapter<PitchStep>[];
  latestByChapter: LatestChapterChecks;
  /** Not a first-year rep (and not in Rookie view): every section shows in full. */
  allOpen?: boolean;
  /** The video checks are still loading: nothing counts as passed yet for a first-year rep. */
  pending?: boolean;
}

/**
 * The whole pitch on one page, in map order, with each lesson's own script word for word.
 * A first-year rep reads the sections they have passed; every other section keeps its place
 * and its title, with x's where the script would be.
 */
export function FullPitchScriptView({ chapters, latestByChapter, allOpen = false, pending = false }: FullPitchScriptViewProps) {
  const shown = (chapter: PitchChapter<PitchStep>) => allOpen || (!pending && chapterComplete(chapter, latestByChapter));
  const firstLocked = chapters.find((chapter) => !shown(chapter))?.number ?? null;

  return (
    <div className="min-w-0 space-y-6" aria-label="Full script" data-full-script>
      {chapters.map((chapter) => {
        const open = shown(chapter);
        return (
          <section key={chapter.number} aria-label={chapter.title} data-script-section={chapter.number} data-state={open ? 'shown' : 'locked'} className="min-w-0">
            <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold text-foreground">
              <span className="min-w-0 flex-1 break-words">{chapter.title}</span>
              {!allOpen && (open
                ? <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-label="Passed" />
                : <Lock className="h-4 w-4 shrink-0 text-white/40" aria-label="Locked" />)}
            </h2>
            {chapter.number === firstLocked && (
              <p className="mt-2 rounded-xl border border-[#FF6A00]/30 bg-[#FF6A00]/[0.06] px-3 py-2 text-sm font-medium text-[#FF8A33]">{FULL_SCRIPT_LOCKED_LINE}</p>
            )}
            <div className="mt-3 space-y-3">
              {chapter.steps.map((step) => {
                const path = getPitchStepPath(step.step_key);
                const style = path ? PITCH_PATH_STYLES[path] : null;
                const script = step.script_md?.trim() ? step.script_md : '';
                return (
                  <article
                    key={step.id}
                    data-script-step={step.step_key}
                    className={cn(
                      'min-w-0 rounded-2xl border p-4 sm:p-5',
                      open
                        ? style ? style.node : 'border-[rgba(255,106,0,0.18)] bg-[#111113]'
                        : 'border-white/[0.08] bg-[#111113]',
                    )}
                  >
                    {open && (
                      <p className={cn('mb-3 flex min-w-0 flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wide', style ? style.text : 'text-[#FF8A33]')}>
                        <span className="min-w-0 break-words">{step.title}</span>
                        {style && <span className={cn('rounded-full border px-2 py-0.5 text-[10px] normal-case tracking-normal', style.pill)}>{style.label}</span>}
                      </p>
                    )}
                    {!script ? (
                      open ? <p className="text-sm text-muted-foreground">Content coming</p> : null
                    ) : open ? (
                      <PitchScript source={script} />
                    ) : (
                      <div aria-hidden="true" data-redacted className="pointer-events-none select-none whitespace-pre-wrap break-all text-[15px] leading-7 text-white/20">
                        {redactScriptByLength(script)}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
