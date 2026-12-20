import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Wordmark } from '@/components/brand/Wordmark';
import { BootcampVideoUpload } from '@/components/bootcamp/BootcampVideoUpload';
import { useRecruitGate, isPetersIntro } from '@/hooks/useRecruitGate';
import { useBootcamp } from '@/hooks/useBootcamp';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { celebrate } from '@/lib/celebrate';
import { RECRUIT_VIDEOS } from '@/lib/recruitTexts';
import { QUESTIONS } from './BootcampPhase1';
import { AGREEMENT_TEXT, COMPLETION_CHECKLIST } from './BootcampPhase3';

const ORANGE_BUTTON = 'min-h-12 w-full [background-image:linear-gradient(135deg,#FF8A33_0%,#FF6A00_52%,#E85D00_100%)] text-white shadow-[0_4px_12px_rgba(255,106,0,0.20)] hover:opacity-95';

type Step = 1 | 2 | 3;
type PointerLike = React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>;

/**
 * The first path for a brand new rep: Welcome, the Sunblock Interview,
 * then the Final Commitment. The other day-one videos and checklist steps stay
 * in the app; they are only skipped here.
 */
export default function RecruitCoursePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const gate = useRecruitGate();
  const { progress, isLoading: bootcampLoading, updatePhase } = useBootcamp();

  const [step, setStep] = useState<Step | null>(null);
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const finishingRef = useRef(false);
  const watchedRef = useRef(false);

  const [checked, setChecked] = useState<boolean[]>(() => COMPLETION_CHECKLIST.map(() => false));
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [signatureName, setSignatureName] = useState('');
  const [hasSigned, setHasSigned] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  const loading = gate.isLoading || bootcampLoading;
  const peter = useMemo(() => gate.items.find(isPetersIntro), [gate.items]);

  // Resume where the rep left off, once.
  useEffect(() => {
    if (loading || step !== null) return;
    setStep(progress?.phase_1_complete ? 3 : peter?.done ? 2 : 1);
  }, [loading, step, progress?.phase_1_complete, peter?.done]);

  // Nobody who is not gated, or who already finished, should sit here.
  useEffect(() => {
    if (loading || finished || finishingRef.current) return;
    if (!gate.locked || progress?.bootcamp_completed) navigate('/app', { replace: true });
  }, [loading, finished, gate.locked, progress?.bootcamp_completed, navigate]);

  const markPeterWatched = async (seconds?: number) => {
    if (!user?.id || !peter?.video_id || peter.done || watchedRef.current) return;
    watchedRef.current = true;
    const { error } = await supabase.from('video_progress').upsert(
      {
        user_id: user.id,
        video_id: peter.video_id,
        watched: true,
        watched_at: new Date().toISOString(),
        ...(seconds ? { duration: Math.round(seconds) } : {}),
      },
      { onConflict: 'user_id,video_id' },
    );
    if (error) {
      watchedRef.current = false;
      return;
    }
    await gate.refresh();
  };

  const continueToSunblock = () => {
    void markPeterWatched();
    setStep(2);
  };

  const handleSunblockUpload = async (path: string) => {
    if (saving) return;
    setSaving(true);
    const ok = await updatePhase(1, { sunblock_video_url: path });
    setSaving(false);
    if (ok) setStep(3);
    else toast.error('Could not save your video. Please try again.');
  };

  const pointerPos = (e: PointerLike) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const point = 'touches' in e ? e.touches[0] : e;
    return {
      x: (point.clientX - rect.left) * (canvas.width / rect.width),
      y: (point.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  const startDraw = (e: PointerLike) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    ctx.strokeStyle = '#0A0A0A';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const pos = pointerPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };

  const draw = (e: PointerLike) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = pointerPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    setHasSigned(true);
  };

  const endDraw = () => { drawingRef.current = false; };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setHasSigned(false);
  };

  const commitmentReady =
    checked.every(Boolean) && !!startDate && !!endDate && signatureName.trim().length > 1 && hasSigned;

  const handleCommit = async () => {
    if (!commitmentReady || saving) return;
    setSaving(true);
    finishingRef.current = true;
    const sigData = canvasRef.current?.toDataURL('image/png') || '';
    // This path skips the Motivation step, so completion is recorded here directly.
    const ok = await updatePhase(3, {
      agreement_start_date: startDate,
      agreement_end_date: endDate,
      signature_name: signatureName,
      signature_data: sigData,
      bootcamp_completed: true,
      bootcamp_completed_at: new Date().toISOString(),
    });
    setSaving(false);
    if (ok) {
      setFinished(true);
      void celebrate('graduation');
    } else {
      finishingRef.current = false;
      toast.error('Could not save your commitment. Please try again.');
    }
  };

  if (finished) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0D0A08] px-5">
        <div className="w-full max-w-md rounded border bg-card p-8 text-center animate-in fade-in duration-300 motion-reduce:animate-none [&.bg-card]:!border-[rgba(255,106,0,0.18)] shadow-[0_6px_18px_rgba(0,0,0,0.28)]">
          <CheckCircle2 className="mx-auto mb-4 h-10 w-10 text-[#FF6A00]" />
          <h1 className="text-xl font-semibold text-foreground">You are in</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Welcome done, interview uploaded, commitment signed.
          </p>
          <Button className={`mt-6 ${ORANGE_BUTTON}`} onClick={() => navigate('/app', { replace: true })}>
            Take me there
          </Button>
        </div>
      </div>
    );
  }

  if (loading || step === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0D0A08]">
        <span className="text-sm text-muted-foreground">Loading</span>
      </div>
    );
  }

  const titles: Record<Step, string> = {
    1: 'Welcome',
    2: 'Sunblock Interview',
    3: 'Final Commitment',
  };

  return (
    <div className="min-h-screen bg-[#0D0A08] px-5 py-10">
      <div className="mx-auto w-full max-w-2xl">
        <Wordmark variant="hero" height={64} className="mx-auto !h-auto w-full max-w-[200px]" />

        <div className="mt-8 rounded border bg-card p-5 [&.bg-card]:!border-[rgba(255,106,0,0.18)] shadow-[0_6px_18px_rgba(0,0,0,0.28)]">
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Step {step} of 3</p>
          <h1 className="mt-2 text-xl font-semibold text-foreground">{titles[step]}</h1>
          <div className="mt-3 flex gap-1.5" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <div key={n} className={`h-1.5 flex-1 rounded-full ${n <= step ? 'bg-[#FF6A00]' : 'bg-muted'}`} />
            ))}
          </div>
        </div>

        {step === 1 && (
          <div className="mt-5">
            <div className="rounded border bg-card p-5 [&.bg-card]:!border-[rgba(255,106,0,0.18)] shadow-[0_6px_18px_rgba(0,0,0,0.28)]">
              <p className="text-sm leading-relaxed text-foreground">Hey, welcome to Trinity.</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Glad you're here. Next up is a short interview, then your commitment.
              </p>
              <div className="mx-auto mt-4 w-full max-w-xs sm:max-w-sm aspect-[9/16] overflow-hidden rounded-xl border border-[rgba(255,106,0,0.18)] bg-black">
                <video controls playsInline preload="metadata" src={RECRUIT_VIDEOS.v1Intro!} className="h-full w-full object-contain" aria-label="Welcome to Trinity from Mathew" />
              </div>
            </div>
            <Button className={`mt-5 ${ORANGE_BUTTON}`} onClick={continueToSunblock}>
              Continue to Sunblock Interview
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="mt-5 rounded border bg-card p-5 [&.bg-card]:!border-[rgba(255,106,0,0.18)] shadow-[0_6px_18px_rgba(0,0,0,0.28)]">
            <p className="text-sm text-muted-foreground">
              Record yourself on your phone reading these questions out loud and answering them. Use good
              lighting and make sure your voice is clear.
            </p>
            <ol className="mt-4 space-y-2">
              {QUESTIONS.map((q, i) => (
                <li key={q} className="flex items-start gap-2 text-sm text-foreground">
                  <span className="mt-0.5 w-4 shrink-0 text-xs text-muted-foreground">{i + 1}.</span>
                  <span>{q}</span>
                </li>
              ))}
            </ol>
            {progress?.phase_1_complete ? (
              <>
                <p className="mt-5 flex items-center gap-2 text-sm text-foreground">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FF6A00]" /> Your interview video is in.
                </p>
                <Button className={`mt-4 ${ORANGE_BUTTON}`} onClick={() => setStep(3)}>
                  Continue to Final Commitment
                </Button>
              </>
            ) : (
              <div className="mt-5">
                <p className="mb-3 text-sm text-muted-foreground">Upload your video below to finish this step.</p>
                <BootcampVideoUpload
                  userId={user?.id || ''}
                  storagePath={`${user?.id}/sunblock`}
                  onUploadComplete={handleSunblockUpload}
                  disabled={saving}
                  prompts={QUESTIONS}
                  minDurationSeconds={60}
                />
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="mt-5 rounded border bg-card p-5 [&.bg-card]:!border-[rgba(255,106,0,0.18)] shadow-[0_6px_18px_rgba(0,0,0,0.28)]">
            <p className="text-sm text-muted-foreground">Your commitment to your team and your office.</p>
            <div className="mt-4 max-h-72 overflow-y-auto rounded border border-border p-4">
              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-muted-foreground">
                {AGREEMENT_TEXT}
              </pre>
            </div>

            <div className="mt-5 space-y-3">
              {COMPLETION_CHECKLIST.map((item, i) => (
                <label key={item} className="flex cursor-pointer items-start gap-3">
                  <Checkbox
                    checked={checked[i]}
                    onCheckedChange={(val) => setChecked((prev) => prev.map((c, idx) => (idx === i ? !!val : c)))}
                    className="mt-0.5 !h-5 !w-5 !min-h-0 !min-w-0 rounded-sm"
                  />
                  <span className="text-sm text-foreground">{item}</span>
                </label>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="commit-start" className="text-xs text-muted-foreground">Start date</Label>
                <Input id="commit-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1 min-h-11" />
              </div>
              <div>
                <Label htmlFor="commit-end" className="text-xs text-muted-foreground">End date</Label>
                <Input id="commit-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1 min-h-11" />
              </div>
            </div>

            <div className="mt-4">
              <Label htmlFor="commit-name" className="text-xs text-muted-foreground">Printed full name</Label>
              <Input id="commit-name" value={signatureName} onChange={(e) => setSignatureName(e.target.value)} autoComplete="name" autoCapitalize="words" className="mt-1 min-h-11" />
            </div>

            <div className="mt-4">
              <div className="mb-1 flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">Signature</Label>
                {hasSigned && (
                  <button type="button" onClick={clearSignature} className="min-h-11 px-2 text-xs text-muted-foreground hover:text-foreground">
                    Clear
                  </button>
                )}
              </div>
              <canvas
                ref={canvasRef}
                width={400}
                height={150}
                aria-label="Draw your signature"
                className="w-full cursor-crosshair touch-none rounded border border-border bg-white"
                onMouseDown={startDraw}
                onMouseMove={draw}
                onMouseUp={endDraw}
                onMouseLeave={endDraw}
                onTouchStart={startDraw}
                onTouchMove={draw}
                onTouchEnd={endDraw}
              />
              {!hasSigned && <p className="mt-1 text-xs text-muted-foreground">Sign with your finger above.</p>}
            </div>

            <Button className={`mt-6 ${ORANGE_BUTTON}`} disabled={!commitmentReady || saving} onClick={() => void handleCommit()}>
              {saving ? 'Saving' : 'Sign my commitment'}
            </Button>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Your manager can see your progress here.
        </p>
      </div>
    </div>
  );
}
