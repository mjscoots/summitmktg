import { usePitchTrack } from '@/hooks/usePitchTrack';
import { useManualProgress } from '@/hooks/useNextManualChapter';
import { chapterComplete, currentChapterIndex } from '@/lib/pitchChapters';

/**
 * The one "what do I do next in training" answer, shared by Learn and Home:
 * pitch sections until they are all passed, then Sales Manual lessons.
 */
export function useNextTrainingStep() {
  const pitch = usePitchTrack();
  const manual = useManualProgress();
  const { complete, chapters, latestByChapter, hasStarted, nextStep } = pitch;
  const nextManualChapter = manual.next;
  const currentSectionTitle = chapters[currentChapterIndex(chapters, latestByChapter)]?.title ?? 'Intro';

  const route = !complete && nextStep
    ? `/app/training/pitch/${nextStep.step_key}`
    : complete
      ? nextManualChapter?.route ?? '/app/training/summer-sales-manual'
      : '/app/training/pitch';
  const title = !complete && nextStep
    ? nextStep.title
    : complete
      ? nextManualChapter?.title ?? 'Sales Manual'
      : 'Learn Your Pitch';
  const label = !hasStarted && !complete ? 'Start' : 'Continue';
  const pitchPassed = chapters.filter((chapter) => chapterComplete(chapter, latestByChapter)).length;
  const done = complete ? manual.completedCount : pitchPassed;
  const total = complete ? manual.totalCount : chapters.length;
  const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  const track = complete ? 'Sales Manual' : 'Learn Your Pitch';
  // When the title is already the track's name, the line under it says where the person is instead of repeating it.
  const context = title !== track ? track : complete ? 'Open the chapter list' : `Current section: ${currentSectionTitle}`;
  const caption = total > 0 ? `${done} of ${total} ${complete ? 'lessons' : 'chapters'}` : track;

  return { pitch, manual, currentSectionTitle, pitchPassed, route, title, label, done, total, percent, track, context, caption };
}
