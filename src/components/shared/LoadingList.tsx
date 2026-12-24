import { cn } from '@/lib/utils';

interface LoadingListProps {
  rows?: number;
  className?: string;
}

const BONE = 'animate-pulse bg-foreground/[0.06] motion-reduce:animate-none';

/** Quiet list skeleton: hairline rows with an avatar and two lines each. */
export function LoadingList({ rows = 5, className }: LoadingListProps) {
  return (
    <div className={cn('divide-y divide-foreground/[0.06]', className)} role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5" aria-hidden="true">
          <div className={cn(BONE, 'h-9 w-9 rounded-full')} />
          <div className="flex-1 space-y-2">
            <div className={cn(BONE, 'h-3 w-1/3 rounded')} />
            <div className={cn(BONE, 'h-2.5 w-1/5 rounded')} />
          </div>
          <div className={cn(BONE, 'h-3 w-10 rounded')} />
        </div>
      ))}
    </div>
  );
}

/** Card grid skeleton for dashboard/stat sections. */
export function LoadingCards({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 lg:grid-cols-4', className)} role="status" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} aria-hidden="true" className={cn(BONE, 'h-[86px] rounded-xl border border-foreground/[0.06]')} />
      ))}
    </div>
  );
}
