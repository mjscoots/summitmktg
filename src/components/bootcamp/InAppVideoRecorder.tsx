import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';

const RECORDER_MIME_TYPES = ['video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];

type RecorderPhase = 'preparing' | 'ready' | 'recording' | 'finishing' | 'error';

interface InAppVideoRecorderProps {
  prompts?: string[];
  minDurationSeconds?: number;
  onComplete: (file: File, elapsedSeconds: number) => void;
  onCancel: () => void;
  onUploadInstead: () => void;
}

function formatClock(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function shortRecordingMessage(elapsedSeconds: number, minimumSeconds: number) {
  return `Video must be at least ${minimumSeconds} seconds long (recorded ${Math.floor(elapsedSeconds)}s). Please record again.`;
}

export function InAppVideoRecorder({
  prompts,
  minDurationSeconds = 0,
  onComplete,
  onCancel,
  onUploadInstead,
}: InAppVideoRecorderProps) {
  const [phase, setPhase] = useState<RecorderPhase>('preparing');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef(0);
  const mountedRef = useRef(false);
  const settledRef = useRef(false);
  const callbacksRef = useRef({ onComplete, onCancel, onUploadInstead });
  callbacksRef.current = { onComplete, onCancel, onUploadInstead };

  const clearRecordingTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopAllTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const cancel = useCallback(() => {
    settledRef.current = true;
    clearRecordingTimer();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Tracks are still stopped below if the recorder cannot stop cleanly.
      }
    }
    stopAllTracks();
    callbacksRef.current.onCancel();
  }, [clearRecordingTimer, stopAllTracks]);

  useEffect(() => {
    let cancelled = false;
    mountedRef.current = true;
    settledRef.current = false;

    const prepareCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorMessage('Camera recording is not supported in this browser. Please upload a recorded video instead.');
        setPhase('error');
        return;
      }
      if (typeof MediaRecorder === 'undefined') {
        setErrorMessage('Video recording is not supported in this browser. Please upload a recorded video instead.');
        setPhase('error');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: true,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          video.setAttribute('playsinline', '');
          await video.play().catch(() => undefined);
        }
        setPhase('ready');
      } catch {
        if (!cancelled) {
          setErrorMessage('Camera or microphone access failed. Please allow access, or upload a recorded video instead.');
          setPhase('error');
        }
      }
    };

    void prepareCamera();

    return () => {
      cancelled = true;
      mountedRef.current = false;
      settledRef.current = true;
      clearRecordingTimer();
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // The stream cleanup below still releases the camera and microphone.
        }
      }
      stopAllTracks();
    };
  }, [clearRecordingTimer, retryKey, stopAllTracks]);

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream || phase !== 'ready') return;

    const mimeType = RECORDER_MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) || '';
    let recorder: MediaRecorder;
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch {
      setErrorMessage('Video recording could not start in this browser. Please upload a recorded video instead.');
      setPhase('error');
      stopAllTracks();
      return;
    }

    chunksRef.current = [];
    settledRef.current = false;
    recorderRef.current = recorder;
    startedAtRef.current = Date.now();
    setElapsedSeconds(0);
    setErrorMessage('');

    const elapsedNow = () => Math.floor((Date.now() - startedAtRef.current) / 1000);

    const finishRecording = () => {
      clearRecordingTimer();
      stopAllTracks();
      if (!mountedRef.current || settledRef.current) return;
      settledRef.current = true;

      const recordedSeconds = elapsedNow();
      setElapsedSeconds(recordedSeconds);
      if (recordedSeconds < minDurationSeconds) {
        chunksRef.current = [];
        setErrorMessage(shortRecordingMessage(recordedSeconds, minDurationSeconds));
        setPhase('error');
        return;
      }

      const recordedType = recorder.mimeType || mimeType || 'video/webm';
      const baseType = recordedType.split(';')[0];
      const blob = new Blob(chunksRef.current, { type: recordedType });
      chunksRef.current = [];
      if (blob.size === 0) {
        setErrorMessage('The recording was empty. Please record again or upload a recorded video.');
        setPhase('error');
        return;
      }

      const extension = baseType === 'video/mp4' ? 'mp4' : 'webm';
      const recordedFile = new File([blob], `sunblock-interview.${extension}`, { type: baseType });
      callbacksRef.current.onComplete(recordedFile, recordedSeconds);
    };

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = finishRecording;
    recorder.onerror = () => {
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          finishRecording();
        }
      } else {
        finishRecording();
      }
    };
    stream.getVideoTracks().forEach((track) => {
      track.onended = () => {
        if (recorder.state !== 'inactive' && !settledRef.current) {
          try {
            recorder.stop();
          } catch {
            finishRecording();
          }
        }
      };
    });

    try {
      recorder.start(1000);
    } catch {
      stopAllTracks();
      setErrorMessage('Video recording could not start. Please record again or upload a recorded video.');
      setPhase('error');
      return;
    }

    setPhase('recording');
    timerRef.current = setInterval(() => setElapsedSeconds(elapsedNow()), 250);
  };

  const finishAndUseVideo = () => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    const recordedSeconds = Math.floor((Date.now() - startedAtRef.current) / 1000);
    if (recordedSeconds < minDurationSeconds) return;

    setElapsedSeconds(recordedSeconds);
    setPhase('finishing');
    try {
      recorder.stop();
    } catch {
      clearRecordingTimer();
      stopAllTracks();
      setErrorMessage('The recording could not be finished. Please record again or upload a recorded video.');
      setPhase('error');
    }
  };

  const retry = () => {
    clearRecordingTimer();
    stopAllTracks();
    chunksRef.current = [];
    setElapsedSeconds(0);
    setErrorMessage('');
    setPhase('preparing');
    setRetryKey((key) => key + 1);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex w-screen flex-col bg-black text-white"
      style={{
        height: '100dvh',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Record Sunblock Interview video"
    >
      <div className="shrink-0 px-4 pb-3 pt-2">
        <p className="text-base font-semibold">Sunblock Interview</p>
        <p className="mt-1 text-xs text-white/50">Read each question out loud, then answer it.</p>
      </div>

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-3 px-4">
        <section className="min-h-0 overflow-y-auto rounded-xl border border-white/10 bg-white/[0.05] p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/50">Your questions</h2>
          <ol className="space-y-3">
            {(prompts || []).map((prompt, index) => (
              <li key={`${index}-${prompt}`} className="flex items-start gap-3 text-sm leading-relaxed text-white">
                <span className="shrink-0 font-semibold text-primary">{index + 1}.</span>
                <span>{prompt}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="relative min-h-0 overflow-hidden rounded-xl border border-white/10 bg-zinc-950">
          <video ref={videoRef} playsInline muted autoPlay className="h-full w-full object-contain" />
          {phase === 'preparing' && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/70 px-6 text-center text-sm text-white/60">
              Requesting camera and microphone access…
            </div>
          )}
          {phase === 'error' && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/80 px-6 text-center">
              <p className="max-w-md text-sm leading-relaxed text-red-300" role="alert">{errorMessage}</p>
            </div>
          )}
        </section>
      </div>

      <div className="shrink-0 space-y-3 px-4 pb-2 pt-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-white/50">Recording time</span>
          <span className="font-mono tabular-nums text-white" aria-live="off">
            {formatClock(elapsedSeconds)} / {formatClock(minDurationSeconds)} min
          </span>
        </div>

        {phase === 'ready' && (
          <Button onClick={startRecording} className="h-12 w-full bg-white font-bold text-black hover:bg-white/90">
            Start recording
          </Button>
        )}
        {phase === 'recording' && (
          <Button
            onClick={finishAndUseVideo}
            disabled={elapsedSeconds < minDurationSeconds}
            className="h-12 w-full bg-white font-bold text-black hover:bg-white/90 disabled:opacity-40"
          >
            Finish &amp; Use Video
          </Button>
        )}
        {phase === 'finishing' && <p className="py-3 text-center text-sm text-white/50">Finishing recording…</p>}
        {phase === 'error' && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button onClick={retry} className="h-11 bg-white font-semibold text-black hover:bg-white/90">
              Record again
            </Button>
            <Button onClick={() => callbacksRef.current.onUploadInstead()} variant="outline" className="h-11 border-white/20 text-white">
              Upload a recorded video
            </Button>
          </div>
        )}
        {phase !== 'error' && phase !== 'finishing' && (
          <button type="button" onClick={cancel} className="min-h-10 w-full text-sm text-white/50 hover:text-white">
            Cancel
          </button>
        )}
        {(phase === 'error' || phase === 'finishing') && (
          <button type="button" onClick={cancel} className="min-h-8 w-full text-xs text-white/40 hover:text-white">
            Cancel
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
