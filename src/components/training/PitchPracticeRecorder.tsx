import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, RefreshCw, Square, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { recordingToWav } from '@/lib/pitchWav';
import { cn } from '@/lib/utils';

const MAX_SECONDS = 180;

type MediaKind = 'audio' | 'video';
type RecorderStatus = 'idle' | 'requesting' | 'recording' | 'recorded' | 'working' | 'result';

interface GradeResult {
  passed: boolean;
  score: number;
  feedback: string[];
  missed: string[];
}

function supportedMimeType(kind: MediaKind) {
  const types = kind === 'video'
    ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm']
    : ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
  return types.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
}

function extensionFor(mimeType: string) {
  if (mimeType.includes('mp4')) return 'mp4';
  if (mimeType.includes('webm')) return 'webm';
  return 'blob';
}

function formatTimer(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

async function functionErrorMessage(error: unknown) {
  const fallback = 'AI grading did not finish. Your recording was not passed. Please try again.';
  const context = (error as { context?: Response })?.context;
  if (!context) return fallback;
  try {
    const body = await context.json() as { error?: string };
    return body.error || fallback;
  } catch {
    return fallback;
  }
}

export function PitchPracticeRecorder({
  stepKey,
  stepId,
  onGraded,
}: {
  stepKey: string;
  stepId: string;
  onGraded: () => void | Promise<void>;
}) {
  const { user } = useAuth();
  const [status, setStatus] = useState<RecorderStatus>('idle');
  const [kind, setKind] = useState<MediaKind>('audio');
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

  const stopRecording = () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  const startRecording = async (nextKind: MediaKind) => {
    setError(null);
    setResult(null);
    setRecording(null);
    setElapsed(0);
    if (!window.navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Recording is not supported in this browser. Try the latest Safari, Chrome or Edge.');
      return;
    }
    setKind(nextKind);
    setStatus('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: nextKind === 'video' ? { facingMode: 'user' } : false,
      });
      streamRef.current = stream;
      if (selfViewRef.current && nextKind === 'video') {
        selfViewRef.current.srcObject = stream;
        await selfViewRef.current.play().catch(() => undefined);
      }
      const mimeType = supportedMimeType(nextKind);
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const actualMime = recorder.mimeType || mimeType || (nextKind === 'video' ? 'video/mp4' : 'audio/mp4');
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
    setStatus('working');
    setError(null);
    setResult(null);
    try {
      const wav = await recordingToWav(recording);
      const timestamp = Date.now();
      const safeStepKey = stepKey.replace(/[^a-zA-Z0-9_-]/g, '-');
      const folder = `${user.id}/${safeStepKey}`;
      const wavPath = `${folder}/${timestamp}.wav`;
      const { error: wavUploadError } = await supabase.storage
        .from('pitch-practice')
        .upload(wavPath, wav, { contentType: 'audio/wav', upsert: false });
      if (wavUploadError) throw new Error('upload');

      if (kind === 'video') {
        const videoPath = `${folder}/${timestamp}.${extensionFor(recordingMime)}`;
        const { error: videoUploadError } = await supabase.storage
          .from('pitch-practice')
          .upload(videoPath, recording, { contentType: recordingMime || 'video/mp4', upsert: false });
        if (videoUploadError) throw new Error('upload');
      }

      const { data, error: gradeError } = await supabase.functions.invoke('grade-pitch-step', {
        body: {
          step_id: stepId,
          storage_path: wavPath,
          media_kind: kind,
          duration_seconds: durationSeconds,
        },
      });
      if (gradeError) throw new Error(await functionErrorMessage(gradeError));
      const graded = data as GradeResult;
      setResult({
        passed: graded.passed === true,
        score: Number(graded.score) || 0,
        feedback: Array.isArray(graded.feedback) ? graded.feedback : [],
        missed: Array.isArray(graded.missed) ? graded.missed : [],
      });
      setStatus('result');
      await onGraded();
    } catch (caught) {
      setStatus('recorded');
      setError(caught instanceof Error && caught.message !== 'upload' && caught.message !== 'Audio decoding is not supported'
        ? caught.message
        : caught instanceof Error && caught.message === 'Audio decoding is not supported'
          ? 'We could not read that recording. Record it again and try once more.'
          : 'The recording could not be uploaded. Check your connection and try again.');
    }
  };

  const busy = status === 'working' || status === 'requesting';

  return (
    <section className="rounded-[var(--radius)] border border-border bg-card p-5" aria-label="Pitch practice">
      <h2 className="text-lg font-semibold text-foreground">Record your attempt</h2>
      <p className="mt-1 text-sm text-muted-foreground">Record up to 3 minutes, then submit it for AI grading.</p>

      {status !== 'recording' && (
        <div className="mt-4 flex flex-wrap gap-3">
          <Button type="button" variant="secondary" className="min-h-11" disabled={busy} onClick={() => void startRecording('audio')}>
            {status === 'requesting' ? <Loader2 className="animate-spin" /> : <Mic />}
            Record voice
          </Button>
          <Button type="button" variant="secondary" className="min-h-11" disabled={busy} onClick={() => void startRecording('video')}>
            <Video />
            Record video
          </Button>
        </div>
      )}

      {kind === 'video' && (status === 'recording' || status === 'requesting') && (
        <video ref={selfViewRef} muted playsInline className="mt-4 aspect-video w-full rounded-lg bg-muted object-cover" aria-label="Live camera view" />
      )}

      {status === 'recording' && (
        <div className="mt-4 space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <p className="text-sm font-semibold tabular-nums text-foreground" aria-live="polite">
            {formatTimer(elapsed)} / 3:00
          </p>
          <Button type="button" variant="destructive" className="min-h-11" onClick={stopRecording}>
            <Square />
            Stop
          </Button>
        </div>
      )}

      {recording && status !== 'recording' && (
        <div className="mt-4 space-y-4">
          {previewUrl && kind === 'video' ? (
            <video src={previewUrl} controls playsInline className="aspect-video w-full rounded-lg bg-muted" aria-label="Recorded pitch preview" />
          ) : previewUrl ? (
            <audio src={previewUrl} controls className="w-full" aria-label="Recorded pitch preview" />
          ) : null}
          <div className="flex flex-wrap gap-3">
            <Button type="button" className="min-h-11" disabled={busy} onClick={() => void submit()}>
              {busy && <Loader2 className="animate-spin" />}
              Submit for grading
            </Button>
            <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={redo}>
              <RefreshCw />
              Redo
            </Button>
          </div>
        </div>
      )}

      {busy && status === 'working' && (
        <p className="mt-3 text-sm text-muted-foreground">Preparing your recording and waiting for AI feedback.</p>
      )}
      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}

      {result && (
        <div className={cn('mt-5 rounded-lg border p-4', result.passed ? 'border-success/40 bg-success/10' : 'border-warning/40 bg-warning/10')}>
          <div className="flex items-center justify-between gap-3">
            <p className={cn('text-lg font-bold', result.passed ? 'text-success' : 'text-warning')}>
              {result.passed ? 'PASS' : 'TRY AGAIN'}
            </p>
            <p className="text-sm font-semibold tabular-nums text-foreground">Score: {result.score}</p>
          </div>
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
    </section>
  );
}
