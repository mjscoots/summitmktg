import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, BookOpen, Check, GitFork, Lock, Repeat, Video } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { isManagerOrAbove } from '@/lib/roles';
import type { PitchStep } from '@/hooks/usePitchTrack';
import { ChapterVideoCheck } from '@/components/training/ChapterVideoCheck';
import { PitchForkModal } from '@/components/training/PitchForkModal';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  CHAPTER_PASS_SCORE,
  CHAPTER_STATE_LABELS,
  PITCH_FORK_QUESTION,
  PITCH_PATH_STYLES,
  buildPitchChapters,
  chapterComplete,
  chapterLocked,
  chapterReadLockedLine,
  chapterState,
  currentChapterIndex,
  readingAheadLine,
  pitchTrackComplete,
  type LatestChapterChecks,
  type PitchChapter,
  type PitchPath,
} from '@/lib/pitchChapters';
import { cn } from '@/lib/utils';

/** Stored chapter numbers of the six map sections. */
const INTRO = 1;
const FRESH = 3;
const SWITCHOVER = 4;
const PRICE = 5;
const BACKYARD = 6;
const OBJECTIONS = 7;

type MapNode = { key: string; label: string; path?: PitchPath };

const FRESH_NODES: MapNode[] = [
  { key: 'fresh-thesis', label: 'Thesis statement' },
  { key: 'fresh-discovery', label: 'Discovery' },
  { key: 'fresh-service', label: 'Service' },
];
const SWITCHOVER_NODES: MapNode[] = [
  { key: 'switch-thesis', label: 'Thesis statement' },
  { key: 'switch-discovery', label: 'Discovery' },
  { key: 'switch-differences', label: 'Differences' },
];
const PRICE_NODES: MapNode[] = [
  { key: 'fresh-pricing', label: 'Fresh Pricing', path: 'fresh' },
  { key: 'fresh-price-sheet', label: 'Fresh Price Sheet', path: 'fresh' },
  { key: 'switch-pricing', label: 'Switchover Pricing', path: 'switchover' },
  { key: 'switch-price-sheet', label: 'Switchover Price Sheet', path: 'switchover' },
  { key: 'close', label: 'Close' },
];
const BACKYARD_NODES: MapNode[] = [
  { key: 'yes-address-close', label: 'Yes, address, close' },
  { key: 'acknowledge', label: 'Acknowledge, drop guard, rapport' },
  { key: 'move', label: 'Move: get to the backyard' },
  { key: 'backyard-rapport', label: 'Rapport' },
  { key: 'hot-buttons', label: 'Gather hot buttons' },
  { key: 'build-value', label: 'Build value' },
  { key: 'urgency', label: 'Create urgency' },
  { key: 'price-drop', label: 'Justified price drop' },
  { key: 'reclose', label: 'Close again' },
];
const OBJECTION_NODES: MapNode[] = [
  { key: 'objections', label: 'Objections' },
  { key: 'new-closes', label: 'New closes' },
];

/**
 * locked: cannot be opened. passed: latest video check passed. current: the section being worked on. open: viewable.
 * reading-ahead: a first-year rep can read the lessons, one section ahead; the video check is still locked.
 * pending: the video checks have not arrived yet, so the real lock state is unknown: dimmed and closed, never open.
 */
export type MapSectionState = 'locked' | 'passed' | 'current' | 'reading-ahead' | 'open' | 'pending';

/**
 * The state of each section on the map. `allOpen` (everyone who is not a first-year rep)
 * only turns locked into open: it never marks a section passed and never moves the current section.
 */
export function pitchSectionStates(
  chapters: Pick<PitchChapter, 'number' | 'requiresVideoCheck'>[],
  latestByChapter: LatestChapterChecks,
  allOpen: boolean,
): Map<number, MapSectionState> {
  const current = pitchTrackComplete(latestByChapter) ? -1 : currentChapterIndex(chapters, latestByChapter);
  return new Map(chapters.map((chapter, index) => {
    if (!allOpen) {
      // A first-year rep: passed, working on it, reading one ahead, or locked.
      const own = chapterState(chapters, index, latestByChapter);
      const state: MapSectionState = own === 'working' ? 'current' : own;
      return [chapter.number, state];
    }
    const locked = chapterLocked(chapters, index, latestByChapter);
    const state: MapSectionState = locked
      ? 'open'
      : chapterComplete(chapter, latestByChapter) ? 'passed' : index === current ? 'current' : 'open';
    return [chapter.number, state];
  }));
}

/**
 * Whether the grader will take a section's video check now. A first-year rep: only when the
 * section is really unlocked. A leader: any section. A returning rep who is not a leader: the
 * section order, because the grader refuses a check whose previous section is not passed.
 */
export function canRecordVideoCheck(sectionLocked: boolean, allOpen: boolean, role: string | null | undefined): boolean {
  return !sectionLocked || (allOpen && isManagerOrAbove(role));
}

const FORK_SEEN_PREFIX = 'trinity_pitch_fork_seen:';
function forkSeen(userId: string) {
  try { return window.localStorage.getItem(FORK_SEEN_PREFIX + userId) === '1'; } catch { return true; }
}
function markForkSeen(userId: string) {
  try { window.localStorage.setItem(FORK_SEEN_PREFIX + userId, '1'); } catch { /* Device storage is optional. */ }
}

function StateIcon({ state, path }: { state: MapSectionState; path?: PitchPath }) {
  if (state === 'pending') return <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-white/30 motion-reduce:animate-none" aria-hidden />;
  if (state === 'locked') return <Lock className="h-3.5 w-3.5 shrink-0 text-white/40" aria-label="Locked" />;
  if (state === 'passed') return <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-label="Passed" />;
  if (state === 'reading-ahead') return <BookOpen className="h-3.5 w-3.5 shrink-0 text-white/60" aria-label="Reading ahead" />;
  return <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', path ? PITCH_PATH_STYLES[path].dot : 'bg-[#FF6A00]')} aria-hidden />;
}

function Pill({ children, tone }: { children: ReactNode; tone: 'sale' | 'no' | 'return' }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-tight',
      tone === 'sale' ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300' : 'border-[#FF6A00]/40 bg-[#FF6A00]/10 text-[#FF8A33]',
    )}>{children}</span>
  );
}

function Down() {
  return (
    <div className="flex flex-col items-center py-1.5" aria-hidden>
      <span className="h-3 w-px bg-white/20" />
      <ArrowDown className="h-3.5 w-3.5 text-white/40" />
    </div>
  );
}

interface PitchRoadmapProps {
  steps: PitchStep[];
  chapters: PitchChapter<PitchStep>[];
  latestByChapter: LatestChapterChecks;
  /** Not a first-year rep: every step and the fork are open, with no padlocks. Nothing is marked passed. */
  allOpen?: boolean;
  /** The video checks are still loading: a first-year rep's sections show dimmed and closed until their real state is known. */
  pending?: boolean;
  onGraded: () => void | Promise<void>;
}

/** Learn Your Pitch as one map, top to bottom. Every step is the existing lesson. */
export function PitchRoadmap({ steps, chapters, latestByChapter, allOpen = false, pending = false, onGraded }: PitchRoadmapProps) {
  const { user, role } = useAuth();
  const userId = user?.id ?? null;
  // The map shows every step from day one, also before the steps have loaded.
  const chapterList = chapters.length > 0 ? chapters : buildPitchChapters<PitchStep>([]);
  const states = pitchSectionStates(chapterList, latestByChapter, allOpen);
  // Lessons are open at once when nothing is locked; ticks and the current section fill in with the checks.
  const stateOf = (chapter: number): MapSectionState => pending ? (allOpen ? 'open' : 'pending') : states.get(chapter) ?? 'locked';
  const closed = (state: MapSectionState) => state === 'locked' || state === 'pending';
  const chapterOf = (chapter: number) => chapterList.find((item) => item.number === chapter);
  const indexOf = (chapter: number) => chapterList.findIndex((item) => item.number === chapter);
  const introPassed = chapterComplete({ number: INTRO }, latestByChapter);

  const [forkOpen, setForkOpen] = useState(false);
  const [introGraded, setIntroGraded] = useState(0);
  const [checkOpen, setCheckOpen] = useState<number | null>(null);

  // The fork opens by itself once: right after the Intro video check passes, or on the
  // first visit after it passed. It stays tappable on the map after that.
  useEffect(() => {
    if (!introPassed || !userId) return;
    if (introGraded === 0 && forkSeen(userId)) return;
    markForkSeen(userId);
    setForkOpen(true);
  }, [introPassed, userId, introGraded]);

  const stepNode = (item: MapNode, section: number, options: { index?: number; path?: PitchPath; subtitle?: ReactNode } = {}) => {
    const state = stateOf(section);
    const path = options.path ?? item.path;
    const style = path ? PITCH_PATH_STYLES[path] : null;
    // A step that is switched off has no lesson to open, so it shows without a link.
    const available = steps.length === 0 || steps.some((step) => step.step_key === item.key);
    const lit = state === 'current' && chapterOf(section)?.steps[0]?.step_key === item.key;
    const className = cn(
      'relative flex min-h-[48px] w-full min-w-0 items-center gap-2 rounded-xl border px-2 py-2 text-left transition-colors sm:px-3',
      style ? style.node : 'border-white/[0.08] bg-[#161619]',
      state !== 'passed' && 'opacity-50 grayscale',
      lit && (style ? style.ring : 'ring-2 ring-[#FF6A00]'),
    );
    const body = (
      <>
        {options.index !== undefined && (
          <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-[10px] font-semibold tabular-nums', style ? style.text : 'text-white/70')}>{options.index}</span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block break-words text-[13px] font-semibold leading-tight text-white sm:text-sm">{item.label}</span>
          {options.subtitle && <span className="mt-0.5 block break-words text-[11px] leading-snug text-white/60">{options.subtitle}</span>}
        </span>
        <StateIcon state={state} path={path} />
      </>
    );
    return (
      <div key={item.key} data-map-step={item.key} data-state={state} data-current={lit || undefined} data-done={state === 'passed' || undefined}>
        {!closed(state) && available ? (
          <Link to={`/app/training/pitch/${item.key}`} className={cn(className, 'hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00]')}>{body}</Link>
        ) : (
          <div aria-disabled="true" className={className}>{body}</div>
        )}
      </div>
    );
  };

  /** Compact button that opens the section's video check in a dialog, so the map stays uncluttered. */
  const videoCheck = (section: number, path?: PitchPath) => {
    const state = stateOf(section);
    const latest = latestByChapter.get(section);
    const passed = latest !== undefined && latest.score >= CHAPTER_PASS_SCORE;
    const className = cn(
      'flex min-h-11 w-full min-w-0 items-center gap-2 rounded-xl border border-dashed px-2 py-1.5 text-left sm:px-3',
      path ? PITCH_PATH_STYLES[path].node : 'border-white/20 bg-white/[0.03]',
      state !== 'passed' && 'opacity-50 grayscale',
    );
    const body = (
      <>
        {state === 'locked' || state === 'reading-ahead' ? <Lock className="h-3.5 w-3.5 shrink-0 text-white/40" aria-label="Locked" /> : <Video className="h-3.5 w-3.5 shrink-0 text-white/70" aria-hidden />}
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold leading-tight text-white">Video check</span>
          <span className={cn('block text-[11px] leading-snug tabular-nums', passed ? 'text-emerald-400' : 'text-white/60')}>
            {passed ? `Passed · ${latest.score}` : latest ? `Last try ${latest.score} · need ${CHAPTER_PASS_SCORE}` : `Pass mark ${CHAPTER_PASS_SCORE}`}
          </span>
        </span>
        {passed && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden />}
      </>
    );
    return (
      <div data-map-check={section}>
        {closed(state) || state === 'reading-ahead' || pending
          ? <div aria-disabled="true" className={cn(className, pending && 'opacity-50')}>{body}</div>
          : <button type="button" className={cn(className, 'hover:border-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00]')} onClick={() => setCheckOpen(section)}>{body}</button>}
      </div>
    );
  };

  const checkProps = (section: number) => {
    const index = indexOf(section);
    const canRecord = index >= 0 && canRecordVideoCheck(chapterLocked(chapterList, index, latestByChapter), allOpen, role);
    return {
      chapter: section,
      isLastChapter: section === OBJECTIONS,
      nextTitle: chapterList[index + 1]?.title,
      // The recorder follows the grader: a first-year rep's real lock, any section for a
      // leader, and the section order for a returning rep (the grader refuses out of order).
      ready: !pending && canRecord,
      // Optional practice for everyone who does not have to pass: no padlock, nothing unlocks.
      optional: allOpen,
      waitNote: !allOpen ? undefined : pending
        ? 'Checking your progress'
        : `Optional practice. Video checks are recorded in order: pass the ${chapterList[index - 1]?.title ?? 'previous'} video check first.`,
      latest: latestByChapter.get(section),
    };
  };

  const sectionClass = (section: number, base: string) => {
    const state = stateOf(section);
    return cn(
      'min-w-0 rounded-2xl border p-2 sm:p-3',
      base,
      state !== 'passed' && 'opacity-50 grayscale',
      state === 'current' && 'ring-1 ring-[#FF6A00]/80',
    );
  };

  const lockReason = (section: number) => {
    const state = stateOf(section);
    const line = state === 'locked'
      ? chapterReadLockedLine(chapterList, indexOf(section), latestByChapter)
      : state === 'reading-ahead' ? readingAheadLine(chapterList, indexOf(section)) : '';
    return line ? <p className="px-0.5 pb-2 text-[11px] leading-snug text-white/60">{line}</p> : null;
  };

  /** A first-year rep (and Rookie view) reads each section's state in words: Passed, Working on it, Reading ahead, Locked. */
  const stateLabel = (section: number) => {
    const state = stateOf(section);
    if (allOpen || state === 'pending' || state === 'open') return null;
    const own = state === 'current' ? 'working' : state;
    return (
      <span
        data-state-label={own}
        className={cn(
          'shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-bold normal-case leading-none tracking-normal',
          own === 'passed' && 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
          own === 'working' && 'border-transparent bg-[#FF6A00] text-black',
          own === 'reading-ahead' && 'border-white/25 bg-white/[0.06] text-white/80',
          own === 'locked' && 'border-white/15 text-white/50',
        )}
      >
        {CHAPTER_STATE_LABELS[own]}
      </span>
    );
  };

  const sectionTitle = (section: number, label: string, tone = 'text-[#FF8A33]') => (
    <>
    <p className={cn('flex min-w-0 items-center gap-1.5 px-0.5 pb-2 text-[11px] font-bold uppercase tracking-wide', tone)}>
      <span className="min-w-0 flex-1 break-words">{label}</span>
      {allOpen && stateOf(section) === 'current' && <span className="shrink-0 rounded-full bg-[#FF6A00] px-1.5 py-0.5 text-[9px] font-bold text-black">Now</span>}
      {stateLabel(section)}
      <StateIcon state={stateOf(section)} />
    </p>
    {lockReason(section)}
    </>
  );

  const column = (section: number, path: PitchPath, nodes: MapNode[], startHere: boolean) => {
    const style = PITCH_PATH_STYLES[path];
    const state = stateOf(section);
    return (
      <section
        aria-label={style.shortLabel}
        data-map-section={section}
        data-state={state}
        className={cn(
          'flex min-w-0 flex-col gap-2 rounded-2xl border p-1.5 sm:p-2.5',
          style.node,
          state !== 'passed' && 'opacity-50 grayscale',
          state === 'current' && style.ring,
        )}
      >
        <div className="flex min-h-[40px] min-w-0 flex-col gap-1 px-0.5">
          <p className={cn('flex min-w-0 items-center gap-1 text-[11px] font-bold uppercase tracking-wide', style.text)}>
            <span className="min-w-0 flex-1 break-words">{style.shortLabel}</span>
            <StateIcon state={state} path={path} />
          </p>
          {stateLabel(section) && <span className="self-start">{stateLabel(section)}</span>}
          {lockReason(section)}
          {startHere && <span className={cn('self-start rounded-full border px-1.5 py-0.5 text-[10px] font-bold leading-none', style.pill)}>Start here</span>}
        </div>
        {nodes.map((item, index) => stepNode(item, section, { path, index: index + 1 }))}
        <div className="mt-auto">{videoCheck(section, path)}</div>
      </section>
    );
  };

  const forkUnlocked = allOpen || (!pending && introPassed);
  const forkBody = (
    <>
      <GitFork className="h-4 w-4 shrink-0 rotate-180 text-[#FF8A33]" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold leading-tight text-white">The fork</span>
        <span className="block text-[11px] leading-snug text-white/60">Not yet, or we have someone</span>
      </span>
      {!forkUnlocked && !pending && <Lock className="h-3.5 w-3.5 shrink-0 text-white/40" aria-label="Locked" />}
    </>
  );
  const forkClass = 'flex min-h-11 w-full items-center gap-2 rounded-xl border border-[#FF6A00]/30 bg-[#FF6A00]/[0.06] px-2.5 py-2 text-left sm:px-3';

  return (
    <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#0A0A0A] p-2.5 text-white sm:p-4" aria-label="Pitch map" aria-busy={pending || undefined}>
      <section aria-label="Intro" data-map-section={INTRO} data-state={stateOf(INTRO)} className={sectionClass(INTRO, 'border-white/[0.08] bg-[#111113]')}>
        {stateLabel(INTRO) && <p className="flex justify-end px-0.5 pb-2">{stateLabel(INTRO)}</p>}
        {stepNode({ key: 'intro', label: 'Intro' }, INTRO, { subtitle: `"${PITCH_FORK_QUESTION}"` })}
        <ul className="mt-2 list-none rounded-xl border border-white/10 bg-white/[0.03]">
          <ChapterVideoCheck
            {...checkProps(INTRO)}
            onGraded={async () => {
              await onGraded();
              setIntroGraded((count) => count + 1);
            }}
          />
        </ul>
      </section>

      <Down />

      <div data-map-fork data-state={forkUnlocked ? 'open' : pending ? 'pending' : 'locked'}>
        {forkUnlocked
          ? <button type="button" className={cn(forkClass, 'hover:border-[#FF6A00]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00]')} onClick={() => setForkOpen(true)}>{forkBody}</button>
          : <div aria-disabled="true" className={cn(forkClass, 'opacity-50')}>{forkBody}</div>}
      </div>

      <div className="grid grid-cols-2 gap-2 pb-1 pt-1.5 sm:gap-3" aria-hidden>
        <div className="flex justify-center"><ArrowDown className="h-3.5 w-3.5 text-emerald-400" /></div>
        <div className="flex justify-center"><ArrowDown className="h-3.5 w-3.5 text-sky-400" /></div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {column(FRESH, 'fresh', FRESH_NODES, true)}
        {column(SWITCHOVER, 'switchover', SWITCHOVER_NODES, false)}
      </div>

      <div className="flex flex-col items-center pb-1.5 pt-2" aria-hidden>
        <span className="h-px w-1/2 bg-gradient-to-r from-emerald-400/70 to-sky-400/70" />
        <span className="h-2 w-px bg-white/20" />
        <ArrowDown className="h-3.5 w-3.5 text-white/40" />
      </div>

      <section aria-label="Price sheet and Close" data-map-section={PRICE} data-state={stateOf(PRICE)} className={sectionClass(PRICE, 'border-white/[0.08] bg-[#111113]')}>
        {sectionTitle(PRICE, 'Price sheet and Close')}
        <div className="flex flex-col gap-2">
          {PRICE_NODES.map((item, index) => stepNode(item, PRICE, { index: index + 1 }))}
          <div className="flex flex-wrap items-center justify-center gap-2 py-0.5">
            <Pill tone="sale">Yes → Sale</Pill>
            <Pill tone="no">No → Backyard</Pill>
          </div>
          {videoCheck(PRICE)}
        </div>
      </section>

      <div className="flex flex-col items-center gap-1 py-1.5">
        <span className="h-3 w-px bg-white/20" aria-hidden />
        <Pill tone="no">No</Pill>
        <ArrowDown className="h-3.5 w-3.5 text-white/40" aria-hidden />
      </div>

      <section aria-label="Backyard" data-map-section={BACKYARD} data-state={stateOf(BACKYARD)} className={sectionClass(BACKYARD, 'border-white/[0.08] bg-[#111113]')}>
        {sectionTitle(BACKYARD, 'Backyard')}
        <div className="flex flex-col gap-2">
          {BACKYARD_NODES.map((item, index) => (
            <div key={item.key} className="flex flex-col gap-2">
              {stepNode(item, BACKYARD, { index: index + 1 })}
              {index === 0 && <div className="flex justify-center"><Pill tone="sale">Yes → Sale</Pill></div>}
            </div>
          ))}
          <p className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#FF6A00]/40 px-3 py-2 text-xs font-semibold text-[#FF8A33]">
            <Repeat className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Returns to Close
          </p>
          {videoCheck(BACKYARD)}
        </div>
      </section>

      <Down />

      <section aria-label="Objections and New closes" data-map-section={OBJECTIONS} data-state={stateOf(OBJECTIONS)} className={sectionClass(OBJECTIONS, 'border-white/[0.08] bg-[#111113]')}>
        {sectionTitle(OBJECTIONS, 'Objections and New closes')}
        <div className="flex flex-col gap-2">
          {OBJECTION_NODES.map((item, index) => stepNode(item, OBJECTIONS, { index: index + 1 }))}
          {videoCheck(OBJECTIONS)}
        </div>
      </section>

      <Link
        to="/app/training/videos?group=core"
        className="mt-3 block rounded-2xl border border-white/[0.08] bg-[#111113] p-4 transition-colors hover:border-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00]"
      >
        <span className="block text-sm font-semibold text-white">Body Language</span>
        <span className="mt-1 block text-xs leading-snug text-white/60">Watch the Body Language videos in Core Training</span>
        <span className="mt-3 inline-flex rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold text-white/60">
          More videos coming soon
        </span>
      </Link>

      <PitchForkModal open={forkOpen} onOpenChange={setForkOpen} steps={steps} />

      <Dialog open={checkOpen !== null} onOpenChange={(open) => { if (!open) setCheckOpen(null); }}>
        <DialogContent className="max-h-[85vh] w-[calc(100vw-1.5rem)] max-w-lg overflow-y-auto rounded-2xl border-white/[0.08] bg-[#111113] p-4 text-white sm:p-6">
          <DialogHeader className="text-left">
            <DialogTitle>{checkOpen !== null ? chapterOf(checkOpen)?.title : ''} video check</DialogTitle>
            <DialogDescription className="text-white/60">Record the whole section on video. Pass mark {CHAPTER_PASS_SCORE}.</DialogDescription>
          </DialogHeader>
          {checkOpen !== null && (
            <ul className="list-none rounded-xl border border-white/10">
              <ChapterVideoCheck {...checkProps(checkOpen)} onGraded={onGraded} />
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const MINI_SLOTS: { numbers: number[]; labels: string[]; paths?: PitchPath[] }[] = [
  { numbers: [INTRO], labels: ['Intro'] },
  { numbers: [FRESH, SWITCHOVER], labels: ['DIY / Fresh', 'Switchover'], paths: ['fresh', 'switchover'] },
  { numbers: [PRICE], labels: ['Price'] },
  { numbers: [BACKYARD], labels: ['Backyard'] },
  { numbers: [OBJECTIONS], labels: ['Objections'] },
];

/** The pitch map shrunk to a strip at the top of a lesson. Tapping it opens the full map. */
export function PitchMiniMap({ chapters, latestByChapter, currentStepKey }: {
  chapters: PitchChapter<PitchStep>[];
  latestByChapter: LatestChapterChecks;
  currentStepKey?: string | null;
}) {
  const here = chapters.find((chapter) => chapter.steps.some((step) => step.step_key === currentStepKey))?.number ?? null;
  return (
    <Link
      to="/app/training/pitch"
      aria-label="Open the pitch map"
      className="mb-4 flex min-h-11 items-stretch gap-1 rounded-xl border border-white/[0.08] bg-[#111113] p-1.5 text-white transition-colors hover:border-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00]"
    >
      {MINI_SLOTS.map((slot) => (
        <span key={slot.numbers.join('-')} className="flex min-w-0 flex-auto flex-col justify-center gap-1">
          {slot.numbers.map((number, index) => {
            const path = slot.paths?.[index];
            const style = path ? PITCH_PATH_STYLES[path] : null;
            const passed = chapterComplete({ number }, latestByChapter);
            const current = here === number;
            return (
              <span
                key={number}
                data-mini-section={number}
                data-current={current || undefined}
                data-passed={passed || undefined}
                className={cn(
                  'flex min-w-0 flex-1 items-center justify-center gap-0.5 whitespace-nowrap rounded-md border px-1 py-1 text-[10px] font-semibold leading-none',
                  style ? cn(style.node, style.text) : 'border-white/10 bg-white/[0.04] text-white/70',
                  !passed && 'opacity-50 grayscale',
                  current && (style ? style.ring : 'ring-2 ring-[#FF6A00] text-white'),
                )}
              >
                {passed && <Check className="h-2.5 w-2.5 shrink-0 text-emerald-400" aria-label="Passed" />}
                <span className="min-w-0 truncate">{slot.labels[index]}</span>
              </span>
            );
          })}
        </span>
      ))}
    </Link>
  );
}
