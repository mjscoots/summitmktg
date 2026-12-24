import { useEffect, useRef, useState } from 'react';
import { Loader2, Lock, RefreshCw, Square, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { CHAPTER_PASS_SCORE } from '@/lib/pitchChapters';
import { cn } from '@/lib/utils';

const MAX_SECONDS = 300;
const MIN_SECONDS = 5;
const MAX_VIDEO_BYTES = 20 * 1024 * 1024;

type RecorderStatus = 'idle' | 'requesting' | 'recording' | 'recorded' | 'working' | 'result';

interface GradeResult {
  passed: boolean;
  score: number;
  feedback: string[];
  missed: string[];
}

function supportedMimeType() {
  const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return types.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
}

function formatTimer(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

async function functionErrorMessage(error: unknown) {
  const fallback = 'AI grading did not finish. Your video was not passed. Please try again.';
  const context = (error as { context?: Response })?.context;
  if (!context) return fallback;
  try {
    const body = await context.json() as { error?: string };
    return body.error || fallback;
  } catch {
    return fallback;
  }
}

/** Last row of an expanded chapter: record the whole chapter on video and have it graded. */
export function ChapterVideoCheck({
  chapter,
  isLastChapter,
  nextTitle,
  ready,
  optional = false,
  waitNote,
  latest,
  onGraded,
}: {
  chapter: number;
  isLastChapter: boolean;
  /** Name of the section a pass opens, shown in the result. */
  nextTitle?: string;
  /** The grader will take this section's video now. */
  ready: boolean;
  /** Practice only: the person does not have to pass, so there is no padlock and a pass unlocks nothing. */
  optional?: boolean;
  /** Shown in place of the lock line when the recorder is not ready and the check is optional. */
  waitNote?: string;
  latest?: { score: number };
  onGraded: () => void | Promise<void>;
}) {
  const { user } = useAuth();
  const [status, setStatus] = useState<RecorderStatus>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [recording, setRecording] = useState<Blob | null>(null);
  const [recordingMime, setRecordingMime] = useState('');
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GradeResult | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const selfViewRef = useRef<HTMLVideoElement | null>(null);
  const recordingViewRef = useRef<HTMLDivElement | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!recording) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(recording);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [recording]);

  useEffect(() => () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    if (status !== 'recording') return;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    recordingViewRef.current?.scrollIntoView({ behavior, block: 'nearest' });
  }, [status]);

  useEffect(() => {
    if (!result) return;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    resultRef.current?.scrollIntoView({ behavior, block: 'nearest' });
  }, [result]);

  const stopRecording = () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  const startRecording = async () => {
    setError(null);
    setResult(null);
    setRecording(null);
    setElapsed(0);
    if (!window.navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Recording is not supported in this browser. Try the latest Safari, Chrome or Edge.');
      return;
    }
    setStatus('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } },
      });
      streamRef.current = stream;
      if (selfViewRef.current) {
        selfViewRef.current.srcObject = stream;
        await selfViewRef.current.play().catch(() => undefined);
      }
      const mimeType = supportedMimeType();
      // A low bitrate keeps a five minute take under the 20 MB grading limit.
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 400_000,
        audioBitsPerSecond: 48_000,
      });
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const actualMime = recorder.mimeType || mimeType || 'video/mp4';
        setRecording(new Blob(chunksRef.current, { type: actualMime }));
        setRecordingMime(actualMime);
        setDurationSeconds(Math.max(1, Math.min(MAX_SECONDS, Math.round((Date.now() - startedAtRef.current) / 1000))));
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        if (selfViewRef.current) selfViewRef.current.srcObject = null;
        setStatus('recorded');
      };
      startedAtRef.current = Date.now();
      recorder.start(1000);
      setStatus('recording');
    } catch {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setStatus('idle');
      setError('Microphone or camera access is unavailable. Check your browser permissions and try again.');
    }
  };

  useEffect(() => {
    if (status !== 'recording') return;
    const timer = window.setInterval(() => {
      const seconds = Math.min(MAX_SECONDS, Math.floor((Date.now() - startedAtRef.current) / 1000));
      setElapsed(seconds);
      if (seconds >= MAX_SECONDS) stopRecording();
    }, 250);
    return () => window.clearInterval(timer);
  }, [status]);

  const redo = () => {
    setRecording(null);
    setPreviewUrl(null);
    setResult(null);
    setError(null);
    setElapsed(0);
    setStatus('idle');
  };

  const submit = async () => {
    if (!recording || !user?.id) return;
    const extension = recordingMime.includes('mp4') ? 'mp4' : recordingMime.includes('webm') ? 'webm' : null;
    if (!extension) {
      setError('This browser recorded a video type that cannot be graded. Try the latest Safari, Chrome or Edge.');
      return;
    }
    if (durationSeconds < MIN_SECONDS) {
      setError('That take is too short. Record the whole section and try again.');
      return;
    }
    if (recording.size > MAX_VIDEO_BYTES) {
      setError('That video is over 20 MB. Record a shorter take and try again.');
      return;
    }
    setStatus('working');
    setError(null);
    setResult(null);
    try {
      const storagePath = `${user.id}/chapter-${chapter}/${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from('pitch-practice')
        .upload(storagePath, recording, { contentType: `video/${extension}`, upsert: false });
      if (uploadError) throw new Error('upload');

      const { data, error: gradeError } = await supabase.functions.invoke('grade-pitch-chapter', {
        body: { chapter, storage_path: storagePath, duration_seconds: durationSeconds },
      });
      if (gradeError) throw new Error(await functionErrorMessage(gradeError));
      const graded = data as GradeResult;
      const score = Number(graded.score) || 0;
      setResult({
        passed: score >= CHAPTER_PASS_SCORE,
        score,
        feedback: Array.isArray(graded.feedback) ? graded.feedback : [],
        missed: Array.isArray(graded.missed) ? graded.missed : [],
      });
      setStatus('result');
      await onGraded();
    } catch (caught) {
      setStatus('recorded');
      setError(caught instanceof Error && caught.message !== 'upload'
        ? caught.message
        : 'The video could not be uploaded. Check your connection and try again.');
    }
  };

  if (!ready && optional) {
    return (
      <li className="flex min-h-[52px] items-center gap-3 px-4 py-2 opacity-60">
        <span className="flex w-12 shrink-0 text-muted-foreground"><Video className="h-4 w-4" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-muted-foreground">Video check</span>
          <span className="block text-xs text-muted-foreground">{waitNote ?? 'Optional practice.'}</span>
        </span>
      </li>
    );
  }

  if (!ready) {
    return (
      <li className="flex min-h-[52px] items-center gap-3 px-4 py-2 opacity-60">
        <span className="flex w-12 shrink-0 text-muted-foreground"><Lock className="h-4 w-4" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-muted-foreground">Video check</span>
          <span className="block text-xs text-muted-foreground">Unlock this section to start the video check.</span>
        </span>
      </li>
    );
  }

  const busy = status === 'working' || status === 'requesting';
  const latestPassed = latest !== undefined && latest.score >= CHAPTER_PASS_SCORE;

  return (
    <li className="px-4 py-2">
      <div className="flex min-h-[36px] items-center gap-3">
        <span className="flex w-12 shrink-0 text-muted-foreground"><Video className="h-4 w-4" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-foreground">Video check</span>
          <span className="block text-xs text-muted-foreground">{optional ? 'Optional practice. ' : ''}Record the whole section on video. Pass mark {CHAPTER_PASS_SCORE}.</span>
          {latest && (
            <span className={cn('block text-xs font-medium tabular-nums', latestPassed ? 'text-success' : 'text-warning')}>
              {latestPassed ? `Passed · ${latest.score}` : `Last try ${latest.score} · need ${CHAPTER_PASS_SCORE}`}
            </span>
          )}
        </span>
      </div>

      <div className="pb-2 pl-[60px] pt-3">
        {status !== 'recording' && !recording && (
          <p className="mb-2 rounded-lg border border-white/[0.08] bg-[#161619] px-3 py-2 text-xs leading-snug text-muted-foreground [.light_&]:border-border [.light_&]:bg-muted/40">
            Before you record: set or prop your phone up so your hands are free to point.
          </p>
        )}
        {status !== 'recording' && !recording && (
          <Button type="button" variant="secondary" className="min-h-11" disabled={busy} onClick={() => void startRecording()}>
            {status === 'requesting' ? <Loader2 className="animate-spin" /> : <Video />}
            Record video check
          </Button>
        )}

        <div ref={recordingViewRef}>
          {(status === 'recording' || status === 'requesting') && (
            <video ref={selfViewRef} muted playsInline className="mt-3 aspect-video w-full rounded-lg bg-muted object-cover" aria-label="Live camera view" />
          )}

          {status === 'recording' && (
            <div className="mt-3 space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
              <p className="text-sm font-semibold tabular-nums text-foreground" aria-live="polite">
                {formatTimer(elapsed)} / 5:00
              </p>
              <Button type="button" variant="destructive" className="min-h-11" onClick={stopRecording}>
                <Square />
                Stop
              </Button>
            </div>
          )}
        </div>

        {recording && status !== 'recording' && (
          <div className="space-y-3">
            {previewUrl && (
              <video src={previewUrl} controls playsInline className="aspect-video w-full rounded-lg bg-muted" aria-label="Recorded video preview" />
            )}
            <div className="flex flex-wrap gap-3">
              {status !== 'result' && (
                <Button type="button" className="min-h-11" disabled={busy} onClick={() => void submit()}>
                  {busy && <Loader2 className="animate-spin" />}
                  Submit for grading
                </Button>
              )}
              <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={redo}>
                <RefreshCw />
                Redo
              </Button>
            </div>
          </div>
        )}

        {status === 'working' && (
          <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">Sending your video for AI grading. This can take up to a minute.</p>
        )}
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}

        {result && (
          <div ref={resultRef} className={cn('mt-4 rounded-lg border p-4', result.passed ? 'border-success/40 bg-success/10' : 'border-warning/40 bg-warning/10')}>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p className={cn('text-lg font-bold', result.passed ? 'text-success' : 'text-warning')}>
                {result.passed ? 'PASS' : 'TRY AGAIN'}
              </p>
              <p className="text-sm font-semibold tabular-nums text-foreground">Score: {result.score} / Pass mark {CHAPTER_PASS_SCORE}</p>
            </div>
            {result.passed && !optional && (
              <p className="mt-2 text-sm text-foreground">
                {isLastChapter ? 'Learn Your Pitch complete.' : nextTitle ? `${nextTitle} is unlocked.` : 'The next section is unlocked.'}
              </p>
            )}
            {result.feedback.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-semibold text-foreground">Coaching notes</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground/90">
                  {result.feedback.map((note, index) => <li key={index}>{note}</li>)}
                </ul>
              </div>
            )}
            {result.missed.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-semibold text-foreground">Missed lines</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground/90">
                  {result.missed.map((line, index) => <li key={index}>{line}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
