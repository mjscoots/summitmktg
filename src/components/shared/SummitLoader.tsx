import { cn } from '@/lib/utils';

interface SummitLoaderProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
}

/** A small neutral spinner for a section that is still loading. The label is read out, not shown large. */
export function SummitLoader({ size = 'md', label, className }: SummitLoaderProps) {
  const px = size === 'sm' ? 14 : size === 'lg' ? 22 : 18;

  return (
    <div
      className={cn('flex flex-col items-center justify-center gap-2.5 py-12', className)}
      role="status"
      aria-label={label || 'Loading'}
    >
      <span
        aria-hidden
        className="block animate-spin rounded-full border-[1.5px] border-foreground/15 border-t-foreground/60 motion-reduce:animate-none"
        style={{ width: px, height: px }}
      />
      {label && <p className="text-[11px] font-medium text-muted-foreground">{label}</p>}
    </div>
  );
}
