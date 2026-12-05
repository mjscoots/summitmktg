import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

function inlineMarkdown(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\([^)]*\))/g).filter(Boolean).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('(') && part.endsWith(')')) {
      return <span key={index} className="italic text-muted-foreground">{part}</span>;
    }
    return <span key={index}>{part}</span>;
  });
}

export function PitchScript({ source, className }: { source: string; className?: string }) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  return (
    <div className={cn('space-y-3 text-[15px] leading-7 text-foreground/90', className)}>
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={index} className="h-1" aria-hidden="true" />;
        if (trimmed.startsWith('### ')) {
          return <h4 key={index} className="pt-2 text-base font-semibold text-foreground">{inlineMarkdown(trimmed.slice(4))}</h4>;
        }
        if (trimmed.startsWith('## ')) {
          return <h3 key={index} className="pt-3 text-lg font-semibold text-foreground">{inlineMarkdown(trimmed.slice(3))}</h3>;
        }
        if (trimmed.startsWith('# ')) {
          return <h2 key={index} className="pt-3 text-xl font-semibold text-foreground">{inlineMarkdown(trimmed.slice(2))}</h2>;
        }
        if (/^[-*]\s+/.test(trimmed)) {
          return (
            <div key={index} className="flex gap-3 pl-2">
              <span className="text-primary" aria-hidden="true">•</span>
              <p>{inlineMarkdown(trimmed.replace(/^[-*]\s+/, ''))}</p>
            </div>
          );
        }
        const customerReply = trimmed.startsWith('(') && trimmed.endsWith(')');
        return (
          <p key={index} className={customerReply ? 'italic text-muted-foreground' : undefined}>
            {inlineMarkdown(trimmed)}
          </p>
        );
      })}
    </div>
  );
}
