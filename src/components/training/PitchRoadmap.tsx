import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, Check, Lock, Repeat } from 'lucide-react';
import type { PitchStep } from '@/hooks/usePitchTrack';
import {
  PITCH_CHAPTERS,
  PITCH_PATH_STYLES,
  buildPitchChapters,
  chapterComplete,
  chapterLocked,
  type LatestChapterChecks,
  type PitchChapter,
  type PitchPath,
} from '@/lib/pitchChapters';
import { cn } from '@/lib/utils';

interface PitchRoadmapProps {
  steps: PitchStep[];
  chapters: PitchChapter<PitchStep>[];
  latestByChapter: LatestChapterChecks;
  currentStepKey?: string | null;
  onNavigate?: () => void;
  onSelectPriceSheet?: () => void;
}

const PRICE_SHEET_KEYS = ['fresh-pricing', 'fresh-price-sheet', 'switch-pricing', 'switch-price-sheet'];
const PRICE_SHEET_CHAPTER = PITCH_CHAPTERS.findIndex((chapter) => chapter.keys.includes('fresh-price-sheet')) + 1;

const FRESH_NODES = [
  { key: 'fresh-thesis', label: 'Thesis statement' },
  { key: 'fresh-discovery', label: 'Discovery' },
  { key: 'fresh-service', label: 'Service' },
];
const SWITCHOVER_NODES = [
  { key: 'switch-thesis', label: 'Thesis statement' },
  { key: 'switch-discovery', label: 'Discovery' },
  { key: 'switch-differences', label: 'Differences' },
];
const NO_LOOP_NODES = [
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

function Connector({ label, className }: { label?: string; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-1 py-1.5', className)} aria-hidden={label ? undefined : true}>
      <span className="h-3 w-px bg-white/20" />
      {label && <span className="rounded-full border border-[#FF6A00]/40 bg-[#FF6A00]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#FF8A33]">{label}</span>}
      <ArrowDown className="h-3.5 w-3.5 text-white/40" aria-hidden />
    </div>
  );
}

export function PitchRoadmap({ steps, chapters, latestByChapter, currentStepKey, onNavigate, onSelectPriceSheet }: PitchRoadmapProps) {
  const currentRef = useRef<HTMLDivElement | null>(null);
  // The map shows every step from day one, also before the steps have loaded.
  const chapterList = chapters.length > 0 ? chapters : buildPitchChapters<PitchStep>([]);

  useEffect(() => {
    if (!currentStepKey) return;
    currentRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [currentStepKey]);

  const chapterIndexOf = (stepKey: string) => PITCH_CHAPTERS.findIndex((chapter) => chapter.keys.includes(stepKey));
  const stateOf = (chapterIndex: number) => {
    if (chapterIndex < 0) return 'open' as const;
    if (chapterLocked(chapterList, chapterIndex, latestByChapter)) return 'locked' as const;
    return chapterComplete(chapterList[chapterIndex], latestByChapter) ? 'passed' as const : 'open' as const;
  };

  const node = (options: {
    id: string;
    label: string;
    subtitle?: ReactNode;
    chapterIndex: number;
    isCurrent: boolean;
    path?: PitchPath;
    index?: number;
    to?: string;
    onClick?: () => void;
  }) => {
    const { id, label, subtitle, chapterIndex, isCurrent, path, index, to, onClick } = options;
    const state = stateOf(chapterIndex);
    const tone = path ? PITCH_PATH_STYLES[path].node : 'border-white/10 bg-[#15151e]';
    const ring = path ? PITCH_PATH_STYLES[path].ring : 'ring-2 ring-[#FF6A00]';
    const glow = path ? `0 0 18px ${PITCH_PATH_STYLES[path].hex}66` : '0 0 18px rgba(255,106,0,0.45)';
    const className = cn(
      'relative flex min-h-[52px] w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors sm:px-3',
      tone,
      state === 'locked' && 'opacity-70',
      isCurrent && ring,
      (to || onClick) && 'hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00]',
    );
    const body = (
      <>
        {isCurrent && (
          <span className="absolute -top-2.5 right-2 rounded-full bg-[#FF6A00] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-black">You are here</span>
        )}
        {index !== undefined && (
          <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-[10px] font-semibold tabular-nums', path ? PITCH_PATH_STYLES[path].text : 'text-white/70')}>{index}</span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block break-words text-[13px] font-semibold leading-tight text-white sm:text-sm">{label}</span>
          {subtitle && <span className="mt-0.5 block break-words text-[11px] leading-snug text-white/55">{subtitle}</span>}
        </span>
        {state === 'locked' ? (
          <Lock className="h-3.5 w-3.5 shrink-0 text-white/40" aria-label="Locked" />
        ) : state === 'passed' ? (
          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-label="Passed" />
        ) : (
          <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', path ? PITCH_PATH_STYLES[path].dot : 'bg-[#FF6A00]')} aria-hidden />
        )}
      </>
    );
    const style = isCurrent ? { boxShadow: glow } : undefined;
    return (
      <div key={id} ref={isCurrent ? currentRef : undefined} data-roadmap-node={id} data-current={isCurrent || undefined}>
        {onClick ? (
          <button type="button" className={className} style={style} onClick={onClick}>{body}</button>
        ) : to ? (
          <Link to={to} className={className} style={style} onClick={() => onNavigate?.()}>{body}</Link>
        ) : (
          <div className={cn(className, 'opacity-60')} style={style}>{body}</div>
        )}
      </div>
    );
  };

  const stepNode = (stepKey: string, label: string, extra: { subtitle?: ReactNode; path?: PitchPath; index?: number } = {}) => {
    // A step that is switched off has no lesson to open, so it shows without a link.
    const available = steps.length === 0 || steps.some((step) => step.step_key === stepKey);
    return node({
      id: stepKey,
      label,
      chapterIndex: chapterIndexOf(stepKey),
      isCurrent: currentStepKey === stepKey,
      to: available ? `/app/training/pitch/${stepKey}` : undefined,
      ...extra,
    });
  };

  const column = (path: PitchPath, tag: string, nodes: { key: string; label: string }[]) => {
    const style = PITCH_PATH_STYLES[path];
    return (
      <div className="flex min-w-0 flex-col">
        <div className="flex flex-col items-center gap-1 pb-1.5">
          <span className={cn('max-w-full rounded-full border px-2 py-0.5 text-center text-[11px] font-semibold leading-tight', style.pill)}>{tag}</span>
          <ArrowDown className={cn('h-3.5 w-3.5', style.text)} aria-hidden />
        </div>
        <div className={cn('flex flex-1 flex-col gap-2.5 rounded-2xl border p-2 sm:p-2.5', style.node)}>
          <p className={cn('px-0.5 text-[11px] font-bold uppercase tracking-wide', style.text)}>{style.shortLabel}</p>
          {nodes.map((item, index) => stepNode(item.key, item.label, { path, index: index + 1 }))}
        </div>
        <div className="flex justify-center pt-1.5" aria-hidden><span className={cn('h-4 w-px', style.dot)} /></div>
      </div>
    );
  };

  const priceSheetCurrent = Boolean(currentStepKey && PRICE_SHEET_KEYS.includes(currentStepKey));

  return (
    <div className="rounded-2xl border border-white/[0.06] bg-[#0D0A08] p-3 text-white sm:p-4" aria-label="Pitch roadmap">
      {stepNode('intro', 'Intro', { subtitle: '4 parts · "Do you guys have someone, or not yet?"' })}

      <div className="flex justify-center py-1.5" aria-hidden><span className="h-3 w-px bg-white/20" /></div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        {column('fresh', 'Not yet / DIY', FRESH_NODES)}
        {column('switchover', 'Have someone', SWITCHOVER_NODES)}
      </div>

      <div className="flex flex-col items-center pb-1.5" aria-hidden>
        <span className="h-px w-1/2 bg-gradient-to-r from-emerald-400/70 to-sky-400/70" />
        <span className="h-2 w-px bg-white/20" />
        <ArrowDown className="h-3.5 w-3.5 text-white/40" />
      </div>

      {node({
        id: 'price-sheet',
        label: 'Price sheet',
        subtitle: (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden />
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400" aria-hidden />
            Fresh/DIY &amp; Switchover
          </span>
        ),
        chapterIndex: PRICE_SHEET_CHAPTER - 1,
        isCurrent: priceSheetCurrent,
        to: onSelectPriceSheet ? undefined : `/app/training/pitch?chapter=${PRICE_SHEET_CHAPTER}`,
        onClick: onSelectPriceSheet ? () => { onSelectPriceSheet(); onNavigate?.(); } : undefined,
      })}
      <Connector />
      {stepNode('close', 'Close')}

      <Connector label="If No" />

      <div className="rounded-2xl border border-[#FF6A00]/25 bg-[#15151e]/60 p-2 sm:p-2.5">
        <p className="px-0.5 pb-2 text-[11px] font-bold uppercase tracking-wide text-[#FF8A33]">The No loop</p>
        <div className="flex flex-col gap-2.5">
          {NO_LOOP_NODES.map((item, index) => stepNode(item.key, item.label, { index: index + 1 }))}
        </div>
        <p className="mt-2.5 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#FF6A00]/40 px-3 py-2 text-xs font-semibold text-[#FF8A33]">
          <Repeat className="h-3.5 w-3.5" aria-hidden />
          Loops back to Close
        </p>
      </div>
    </div>
  );
}
