import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

const RADIUS = 34;
const LENGTH = 2 * Math.PI * RADIUS;

/** Real progress as a ring: the arc sweeps in once when it appears. */
export function ProgressRing({ percent, size = 84, className, label }: { percent: number; size?: number; className?: string; label?: string }) {
  const [drawn, setDrawn] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setDrawn(percent));
    return () => cancelAnimationFrame(frame);
  }, [percent]);
  return (
    <span className={cn('relative flex shrink-0 items-center justify-center', className)} style={{ width: size, height: size }} role="img" aria-label={label ?? `${percent}% complete`}>
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r={RADIUS} fill="none" stroke="currentColor" className="text-white/[0.09] [.light_&]:text-black/10" strokeWidth="6" />
        <circle
          cx="40" cy="40" r={RADIUS} fill="none" stroke="#FF6A00" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={LENGTH}
          strokeDashoffset={LENGTH * (1 - drawn / 100)}
          className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
        />
      </svg>
      <span className="absolute font-bold tabular-nums text-foreground" style={{ fontSize: Math.round(size * 0.22) }}>{percent}%</span>
    </span>
  );
}
