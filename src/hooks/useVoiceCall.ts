import { useCallback, useEffect, useRef, useState } from 'react';
import { streamAskSummit, type AskSummitMessage } from '@/lib/askSummitStream';
import { pickVoice, primeSpeech, speechRecognitionCtor, speechSynthesisAvailable, splitForSpeech, stripForSpeech } from '@/lib/voiceSpeech';

export type VoiceCallMode = 'ask' | 'practice';
/**
 * idle: not started. listening: mic open. thinking: waiting for the reply.
 * speaking: reply being read aloud. paused: on the call but the mic is not
 * listening (muted, blocked or not supported). ended: feedback was given.
 */
export type VoiceCallStatus = 'idle' | 'listening' | 'thinking' | 'speaking' | 'paused' | 'ended';

export interface VoiceCallMessage extends AskSummitMessage {
  feedback?: boolean;
}

/** The rep's silent opener in Door Practice: the homeowner answers the door first. */
export const KNOCK = '*knock knock*';
/** How long the rep has to stop talking before their words are sent. */
export const SILENCE_MS = 1500;

const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(' ');

interface Options {
  initialMode: VoiceCallMode;
  activeVertical?: string | null;
}

export function useVoiceCall({ initialMode, activeVertical }: Options) {
  const [mode, setMode] = useState<VoiceCallMode>(initialMode);
  const [status, setStatusState] = useState<VoiceCallStatus>('idle');
  const [messages, setMessagesState] = useState<VoiceCallMessage[]>([]);
  const [heard, setHeard] = useState('');
  const [caption, setCaption] = useState('');
  const [muted, setMuted] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [micBlocked, setMicBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackGiven, setFeedbackGiven] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  const canListen = useRef(Boolean(speechRecognitionCtor())).current;
  const canSpeak = useRef(speechSynthesisAvailable()).current;

  const activeRef = useRef(false);
  const genRef = useRef(0);
  const modeRef = useRef<VoiceCallMode>(initialMode);
  const statusRef = useRef<VoiceCallStatus>('idle');
  const messagesRef = useRef<VoiceCallMessage[]>([]);
  const threadRef = useRef<string | null>(null);
  const verticalRef = useRef(activeVertical);
  verticalRef.current = activeVertical;

  const mutedRef = useRef(false);
  const speakerRef = useRef(true);
  const micBlockedRef = useRef(false);

  const recRef = useRef<any>(null);
  const wantListenRef = useRef(false);
  const bufferRef = useRef('');
  const sessionRef = useRef('');
  const silenceTimer = useRef<number | null>(null);
  const restartTimer = useRef<number | null>(null);
  const quickEndsRef = useRef(0);

  const abortRef = useRef<AbortController | null>(null);
  const speakDoneRef = useRef<(() => void) | null>(null);
  const utterancesRef = useRef<SpeechSynthesisUtterance[]>([]);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  const setStatus = (next: VoiceCallStatus) => {
    statusRef.current = next;
    setStatusState(next);
  };
  const setMessages = (next: VoiceCallMessage[]) => {
    messagesRef.current = next;
    setMessagesState(next);
  };

  // Voices load late on some browsers.
  useEffect(() => {
    if (!canSpeak) return;
    const synth = window.speechSynthesis;
    const load = () => {
      try {
        voicesRef.current = synth.getVoices() ?? [];
      } catch {
        voicesRef.current = [];
      }
    };
    load();
    synth.addEventListener?.('voiceschanged', load);
    return () => synth.removeEventListener?.('voiceschanged', load);
  }, [canSpeak]);

  const clearTimers = () => {
    if (silenceTimer.current) window.clearTimeout(silenceTimer.current);
    if (restartTimer.current) window.clearTimeout(restartTimer.current);
    silenceTimer.current = null;
    restartTimer.current = null;
  };

  const stopListening = () => {
    wantListenRef.current = false;
    clearTimers();
    const rec = recRef.current;
    recRef.current = null;
    if (rec) {
      try {
        rec.onresult = rec.onerror = rec.onend = null;
        rec.abort();
      } catch {
        // already stopped
      }
    }
  };

  const stopSpeaking = () => {
    if (canSpeak) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // nothing was speaking
      }
    }
    speakDoneRef.current?.();
  };

  const blockMic = (message: string) => {
    stopListening();
    micBlockedRef.current = true;
    setMicBlocked(true);
    setError(message);
    if (activeRef.current && statusRef.current === 'listening') setStatus('paused');
  };

  const flush = () => {
    const text = join(bufferRef.current, sessionRef.current);
    if (!text) return;
    stopListening();
    bufferRef.current = '';
    sessionRef.current = '';
    setHeard('');
    void sendTurn(text);
  };

  const spawnRecognition = () => {
    const Ctor = speechRecognitionCtor();
    if (!Ctor || !activeRef.current || !wantListenRef.current) return;
    let rec: any;
    const startedAtMs = Date.now();
    try {
      rec = new Ctor();
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      // Android repeats words in continuous mode, so there each phrase is its own short session.
      rec.continuous = !/android/i.test(navigator.userAgent || '');
    } catch {
      blockMic('The microphone could not start on this browser. You can type instead.');
      return;
    }

    rec.onresult = (event: any) => {
      if (recRef.current !== rec) return;
      let finals = '';
      let interim = '';
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const said = result?.[0]?.transcript ?? '';
        if (result.isFinal) finals = join(finals, said);
        else interim = join(interim, said);
      }
      sessionRef.current = join(finals, interim);
      const all = join(bufferRef.current, sessionRef.current);
      setHeard(all);
      if (all) {
        quickEndsRef.current = 0;
        if (silenceTimer.current) window.clearTimeout(silenceTimer.current);
        silenceTimer.current = window.setTimeout(flush, SILENCE_MS);
      }
    };

    rec.onerror = (event: any) => {
      if (recRef.current !== rec) return;
      const code = event?.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        blockMic('Microphone access is off. Allow the microphone for this site, or type instead.');
      } else if (code === 'audio-capture') {
        blockMic('No microphone was found. You can type instead.');
      } else if (code === 'network') {
        quickEndsRef.current += 2;
      }
      // no-speech and aborted are normal: the session ends and a new one starts.
    };

    rec.onend = () => {
      if (recRef.current !== rec) return;
      recRef.current = null;
      bufferRef.current = join(bufferRef.current, sessionRef.current);
      sessionRef.current = '';
      if (!wantListenRef.current || !activeRef.current) return;
      if (Date.now() - startedAtMs < 400) quickEndsRef.current += 1;
      if (quickEndsRef.current >= 6) {
        blockMic('Voice input is not working on this browser right now. You can type instead.');
        return;
      }
      restartTimer.current = window.setTimeout(spawnRecognition, 150 + quickEndsRef.current * 250);
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      recRef.current = null;
      blockMic('The microphone could not start. Tap Turn on microphone, or type instead.');
    }
  };

  const startListening = () => {
    if (!activeRef.current) return;
    stopListening();
    bufferRef.current = '';
    sessionRef.current = '';
    setHeard('');
    if (!canListen || micBlockedRef.current || mutedRef.current) {
      setStatus('paused');
      return;
    }
    wantListenRef.current = true;
    setStatus('listening');
    spawnRecognition();
  };

  const speak = (text: string) =>
    new Promise<void>((resolve) => {
      const chunks = splitForSpeech(text);
      if (!canSpeak || !speakerRef.current || chunks.length === 0) {
        resolve();
        return;
      }
      const synth = window.speechSynthesis;
      let done = false;
      // Some browsers never report the end of speech; this keeps the call moving.
      const watchdog = window.setTimeout(() => finish(), Math.max(6000, text.length * 130));
      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(watchdog);
        utterancesRef.current = [];
        if (speakDoneRef.current === finish) speakDoneRef.current = null;
        resolve();
      };
      speakDoneRef.current = finish;
      try {
        synth.cancel();
        setStatus('speaking');
        const voice = pickVoice(voicesRef.current.length ? voicesRef.current : synth.getVoices() ?? []);
        chunks.forEach((chunk, index) => {
          const utterance = new SpeechSynthesisUtterance(chunk);
          if (voice) {
            utterance.voice = voice;
            utterance.lang = voice.lang;
          } else {
            utterance.lang = 'en-US';
          }
          utterance.rate = 1.02;
          utterance.pitch = 1;
          if (index === chunks.length - 1) utterance.onend = finish;
          utterance.onerror = finish;
          // Kept in a ref: some browsers drop utterances that nothing points to.
          utterancesRef.current.push(utterance);
          synth.speak(utterance);
        });
      } catch {
        finish();
      }
    });

  async function sendTurn(text: string, finish = false) {
    if (!activeRef.current) return;
    const gen = ++genRef.current;
    abortRef.current?.abort();
    stopListening();
    stopSpeaking();
    setError(null);
    setCaption('');

    if (!finish) setMessages([...messagesRef.current, { role: 'user', content: text }]);
    setStatus('thinking');

    const controller = new AbortController();
    abortRef.current = controller;
    const callMode = modeRef.current;

    try {
      const raw = await streamAskSummit(
        {
          messages: messagesRef.current.slice(-40).map(({ role, content }) => ({ role, content })),
          mode: callMode,
          finish: finish || undefined,
          voice: true,
          thread_id: threadRef.current,
          active_vertical: verticalRef.current ?? undefined,
        },
        {
          signal: controller.signal,
          onDelta: (soFar) => {
            if (gen === genRef.current) setCaption(stripForSpeech(soFar));
          },
          onThread: (id) => {
            if (gen === genRef.current) threadRef.current = id;
          },
        },
      );
      if (gen !== genRef.current || !activeRef.current) return;

      const reply =
        stripForSpeech(raw) ||
        (finish ? 'No feedback available for this session.' : callMode === 'ask' ? "I don't have that. Ask your manager." : 'Sorry, what was that?');
      setCaption(reply);
      setMessages([...messagesRef.current, { role: 'assistant', content: reply, feedback: finish || undefined }]);
      if (finish) setFeedbackGiven(true);

      await speak(reply);
      if (gen !== genRef.current || !activeRef.current) return;
      if (finish) setStatus('ended');
      else startListening();
    } catch (err) {
      if (gen !== genRef.current || !activeRef.current) return;
      setError(err instanceof Error && err.name !== 'AbortError' ? err.message : 'That did not go through. Try again.');
      startListening();
    }
  }

  const begin = () => {
    activeRef.current = true;
    quickEndsRef.current = 0;
    if (modeRef.current === 'practice') void sendTurn(KNOCK);
    else startListening();
  };

  const halt = () => {
    activeRef.current = false;
    genRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    stopListening();
    stopSpeaking();
    bufferRef.current = '';
    sessionRef.current = '';
  };

  /** Starts the call. Call it from a tap so the phone lets the page talk. */
  const start = useCallback(() => {
    if (activeRef.current) return;
    primeSpeech();
    setError(null);
    setStartedAt((at) => at ?? Date.now());
    begin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const end = useCallback(() => {
    halt();
    setHeard('');
    setCaption('');
    setStatus('idle');
    setStartedAt(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Fresh conversation in the given mode; the call itself stays connected. */
  const switchMode = useCallback((next: VoiceCallMode) => {
    const wasActive = activeRef.current;
    halt();
    modeRef.current = next;
    setMode(next);
    setMessages([]);
    threadRef.current = null;
    setFeedbackGiven(false);
    setHeard('');
    setCaption('');
    setError(null);
    if (wasActive) begin();
    else setStatus('idle');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (!activeRef.current) return;
    if (next && statusRef.current === 'listening') {
      stopListening();
      setHeard('');
      setStatus('paused');
    } else if (!next && statusRef.current === 'paused') {
      startListening();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleSpeaker = useCallback(() => {
    const next = !speakerRef.current;
    speakerRef.current = next;
    setSpeakerOn(next);
    if (!next && statusRef.current === 'speaking') stopSpeaking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Tap to cut in while the reply is being spoken; the mic opens straight away. */
  const interrupt = useCallback(() => {
    if (statusRef.current === 'speaking') stopSpeaking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Typed turn, for browsers without voice input or when the mic is off. */
  const sendText = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean || !activeRef.current || statusRef.current === 'thinking' || statusRef.current === 'ended') return;
    void sendTurn(clean.slice(0, 4000));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const repTurns = messages.filter((m) => m.role === 'user' && m.content !== KNOCK).length;
  const canGetFeedback = mode === 'practice' && !feedbackGiven && status !== 'thinking' && status !== 'idle' && repTurns > 0;

  /** Door Practice only: ends the roleplay and asks the existing backend for coaching feedback. */
  const getFeedback = useCallback(() => {
    if (modeRef.current !== 'practice' || !activeRef.current || statusRef.current === 'thinking' || statusRef.current === 'ended') return;
    if (!messagesRef.current.some((m) => m.role === 'user' && m.content !== KNOCK)) return;
    void sendTurn('', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Asks the browser for the microphone again. Call it from a tap. */
  const retryMic = useCallback(() => {
    micBlockedRef.current = false;
    setMicBlocked(false);
    setError(null);
    quickEndsRef.current = 0;
    if (mutedRef.current) {
      mutedRef.current = false;
      setMuted(false);
    }
    if (activeRef.current && statusRef.current === 'paused') startListening();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leaving the screen always hangs up: no open mic, no voice still talking.
  useEffect(() => () => halt(), []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    mode,
    status,
    messages,
    heard,
    caption,
    muted,
    speakerOn,
    micBlocked,
    canListen,
    canSpeak,
    error,
    feedbackGiven,
    canGetFeedback,
    startedAt,
    start,
    end,
    switchMode,
    toggleMute,
    toggleSpeaker,
    interrupt,
    sendText,
    getFeedback,
    retryMic,
  };
}
