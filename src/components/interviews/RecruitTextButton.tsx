import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { RECRUIT_TEXT_LABELS, recruitText, type RecruitTextStep } from '@/lib/recruitTexts';

interface RecruitTextButtonProps {
  step: RecruitTextStep;
  label?: string;
  className?: string;
}

export function RecruitTextButton({ step, label, className }: RecruitTextButtonProps) {
  const [copied, setCopied] = useState(false);
  const { profile } = useAuth();
  const text = label ?? RECRUIT_TEXT_LABELS[step];

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const message = recruitText(step, '', profile?.full_name ?? '');
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      toast.success('Recruit text copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy');
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-surface text-muted-foreground transition-all duration-180 hover:border-primary/30 hover:bg-primary/[0.06] hover:text-foreground',
        'min-h-9 px-3 text-xs font-semibold',
        className
      )}
      aria-label={text}
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
      <span>{copied ? 'Copied' : text}</span>
    </button>
  );
}
