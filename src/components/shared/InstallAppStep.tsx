import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { getDeferredPrompt, isStandalone } from '@/lib/installPrompt';
import { toast } from 'sonner';
import { Smartphone } from 'lucide-react';

const DONE_KEY = 'trnty_install_step_done';
let autoShown = false;

function hasFinished() {
  try { return localStorage.getItem(DONE_KEY) !== null; } catch { return false; }
}

/** `banner` shows a small Add to home screen button in place, for the sign-up card. */
export function InstallAppStep({ banner = false }: { banner?: boolean }) {
  const { user, isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(() => !!getDeferredPrompt());
  const [installing, setInstalling] = useState(false);
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const safari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Instagram|FBAN|FBAV|GSA/i.test(ua);
  const android = /Android/i.test(ua);

  const finish = () => {
    try { localStorage.setItem(DONE_KEY, '1'); } catch { /* Device storage is unavailable. */ }
    autoShown = true;
    setOpen(false);
  };

  useEffect(() => {
    const createdAt = user?.created_at ? new Date(user.created_at).getTime() : NaN;
    const age = Date.now() - createdAt;
    if (!banner && isAuthenticated && age >= 0 && age <= 7 * 24 * 60 * 60 * 1000 && !isStandalone() && !hasFinished() && !autoShown) {
      autoShown = true;
      try { localStorage.setItem(DONE_KEY, '1'); } catch { /* Remembered for this session only. */ }
      setOpen(true);
    }
  }, [banner, isAuthenticated, user?.created_at]);

  useEffect(() => {
    const show = () => setOpen(true);
    const update = () => setReady(!!getDeferredPrompt());
    const installed = () => finish();
    window.addEventListener('trnty:open-install', show);
    window.addEventListener('trnty:install-ready', update);
    window.addEventListener('trnty:installed', installed);
    return () => {
      window.removeEventListener('trnty:open-install', show);
      window.removeEventListener('trnty:install-ready', update);
      window.removeEventListener('trnty:installed', installed);
    };
  }, []);

  const install = async () => {
    const prompt = getDeferredPrompt();
    if (!prompt) { setReady(false); return; }
    setInstalling(true);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') finish();
      else setReady(false);
    } catch {
      setReady(false);
      toast.error('Use the browser menu to add Trinity.');
    } finally { setInstalling(false); }
  };

  return (
    <>
    {banner && !isStandalone() && (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <Smartphone className="h-4 w-4 shrink-0" />
        Add to home screen
      </button>
    )}
    <Sheet open={open} onOpenChange={(value) => { if (!value) finish(); else setOpen(true); }}>
      <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto [&>button]:min-h-11 [&>button]:min-w-11">
        <div className="mx-auto max-w-lg space-y-5 pb-4">
          <SheetHeader className="pr-8 text-left">
            <SheetTitle>Put Trinity on your home screen</SheetTitle>
            <SheetDescription>It opens like an app, full screen, one tap away.</SheetDescription>
          </SheetHeader>
          <div className="space-y-2 text-sm text-foreground">
            {ios ? <>
              {!safari && <p>Open this page in Safari first.</p>}
              <p>1. Tap the Share button at the bottom of Safari.</p>
              <p>2. Scroll and tap Add to Home Screen.</p>
              <p>3. Tap Add.</p>
            </> : android ? ready ? (
              <Button className="min-h-11 w-full" disabled={installing} onClick={() => void install()}>Install Trinity</Button>
            ) : <>
              <p>1. Tap the three dots menu in Chrome.</p>
              <p>2. Tap Install app or Add to Home screen.</p>
              <p>3. Tap Install.</p>
            </> : <p>On a computer, use the install icon in the address bar, or open this link on your phone.</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-11 flex-1" onClick={finish}>Done</Button>
            <Button variant="outline" className="min-h-11 flex-1" onClick={finish}>Not now</Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
    </>
  );
}