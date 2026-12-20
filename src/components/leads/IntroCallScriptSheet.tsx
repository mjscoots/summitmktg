import { ScrollText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { INTRO_CALL_MANAGER_NOTES, INTRO_CALL_SCRIPT, INTRO_CALL_FOLLOW_UP } from '@/data/introCallScript';

interface IntroCallScriptSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadName?: string | null;
}

const SECTION = 'rounded-2xl border border-[#FF6A00]/[0.18] bg-white/[0.02] p-4 sm:p-5';
const COPY = 'inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-[#FF6A00]/30 px-3 text-sm font-semibold text-[#FF6A00] hover:bg-[#FF6A00]/10';

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Copied.');
  } catch {
    toast.error('Could not copy. Select the text and copy it manually.');
  }
}

export function IntroCallScriptSheet({ open, onOpenChange, leadName }: IntroCallScriptSheetProps) {
  const firstName = leadName?.trim().split(/\s+/)[0];
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl border-[#FF6A00]/[0.18] bg-[#0D0A08] px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] text-white sm:px-6">
        <div className="mx-auto max-w-3xl space-y-4">
          <SheetHeader className="pr-8 text-left">
            <SheetTitle className="text-white">Intro call script</SheetTitle>
            <SheetDescription className="text-white/60">{firstName ? `For ${firstName}` : 'Intro call: manager notes, script, and follow-up.'}</SheetDescription>
          </SheetHeader>
          <section className={SECTION}>
            <h2 className="mb-3 font-semibold text-[#FF6A00]">Intro call: manager notes</h2>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-white/80">
              {INTRO_CALL_MANAGER_NOTES.map(note => <li key={note}>{note}</li>)}
            </ul>
          </section>
          <section className={SECTION}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-semibold text-[#FF6A00]">Intro call script</h2>
              <button type="button" className={COPY} aria-label="Copy intro call script" onClick={() => void copyText(INTRO_CALL_SCRIPT)}>Copy</button>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-white/80">{INTRO_CALL_SCRIPT}</p>
          </section>
          <section className={SECTION}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-semibold text-[#FF6A00]">After the intro call</h2>
              <button type="button" className={COPY} aria-label="Copy after the intro call" onClick={() => void copyText(INTRO_CALL_FOLLOW_UP)}>Copy</button>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-white/80">{INTRO_CALL_FOLLOW_UP}</p>
          </section>
          <Link to="/app/interview-process" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#FF6A00] hover:underline">Full interview process and practice</Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function ScriptButton({ leadName, onOpen }: { leadName?: string | null; onOpen: () => void }) {
  return (
    <button
      type="button"
      aria-label={leadName ? `Open intro call script for ${leadName}` : 'Open intro call script'}
      className="mt-3 inline-flex min-h-11 items-center justify-center gap-1.5 self-start rounded-xl border border-[#FF6A00]/30 bg-[#FF6A00]/5 px-3 text-[13px] font-semibold text-[#FF6A00] hover:bg-[#FF6A00]/10"
      onClick={event => {
        event.preventDefault();
        event.stopPropagation();
        onOpen();
      }}
    >
      <ScrollText className="h-4 w-4" aria-hidden="true" /> Script
    </button>
  );
}
