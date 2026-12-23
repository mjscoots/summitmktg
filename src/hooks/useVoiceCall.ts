import { useCallback, useEffect, useRef, useState } from 'react';
import { streamAskSummit, type AskSummitMessage } from '@/lib/askSummitStream';
import {
  extractSpeakableSentence,
  isIOS,
  pickVoice,
  primeSpeech,
  speechRecognitionCtor,
  speechSynthesisAvailable,
  splitForSpeech,
  stripForSpeech,
} from '@/lib/voiceSpeech';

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
export const SILENCE_MS = 850;
/** Each phrase is its own short mic session; the next one opens this fast so no words are lost. */
const RESTART_MS = 60;
/** iPhone needs a moment to hand the sound output back after the mic closes. */
const IOS_MIC_RELEASE_MS = 150;
/** Speaking in the same instant as a cancel makes iPhone drop the new words. */
const CANCEL_SETTLE_MS = 80;
/** If the voice has not started by now, it is retried once with the phone's default voice. */
const START_WATCHDOG_MS = 900;
/** Long replies are nudged so the phone does not pause them part way. */
const HEARTBEAT_MS = 10_000;

const join = (...parts: string[]) => parts.map((part) => part.trim()).filter(Boolean).join(' ');

interface Heard {
  final: string;
  interim: string;
}
const NOTHING_HEARD: Heard = { final: '', interim: '' };

/** One reply being read aloud, fed a sentence at a time while it is still arriving. */
interface Speech {
  enqueue: (text: string) => void;
  /** No more sentences are coming. */
  close: () => void;
  stop: () => void;
  done: Promise<void>;
}

interface Options {
  initialMode: VoiceCallMode;
  activeVertical?: string | null;
}

export function useVoiceCall({ initialMode, activeVertical }: Options) {
  const [mode, setMode] = useState<VoiceCallMode>(initialMode);
  const [status, setStatusState] = useState<VoiceCallStatus>('idle');
  const [messages, setMessagesState] = useState<VoiceCallMessage[]>([]);
  const [heardParts, setHeardParts] = useState<Heard>(NOTHING_HEARD);
  const [caption, setCaption] = useState('');
  const [muted, setMuted] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [micBlocked, setMicBlocked] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackGiven, setFeedbackGiven] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  const canListen = useRef(Boolean(speechRecognitionCtor())).current;
  const canSpeak = useRef(speechSynthesisAvailable()).current;
  const onIOS = useRef(isIOS()).current;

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
  /** Words from mic sessions that already closed during this turn. */
  const bufferRef = useRef('');
  /** Words from the open mic session: settled ones, and ones the phone may still change. */
  const sessionFinalRef = useRef('');
  const sessionInterimRef = useRef('');
  const silenceTimer = useRef<number | null>(null);
  const restartTimer = useRef<number | null>(null);
  const quickEndsRef = useRef(0);
  const micReleasedAtRef = useRef(0);

  const abortRef = useRef<AbortController | null>(null);
  const speechRef = useRef<Speech | null>(null);
  const cancelledAtRef = useRef(0);
  const lastReplyRef = useRef('');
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
  const publishHeard = () => {
    const final = join(bufferRef.current, sessionFinalRef.current);
    const interim = sessionInterimRef.current.trim();
    setHeardParts((prev) => (prev.final === final && prev.interim === interim ? prev : { final, interim }));
  };
  const clearHeard = () => {
    bufferRef.current = '';
    sessionFinalRef.current = '';
    sessionInterimRef.current = '';
    setHeardParts(NOTHING_HEARD);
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
      micReleasedAtRef.current = Date.now();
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
        // Only a reply of ours is cancelled: cancelling the silent wake-up from the opening
        // tap, or cancelling right before speaking, leaves iPhone with no sound.
        if (speechRef.current) {
          window.speechSynthesis.cancel();
          cancelledAtRef.current = Date.now();
        }
      } catch {
        // nothing was speaking
      }
    }
    speechRef.current?.stop();
  };

  const blockMic = (message: string) => {
    stopListening();
    micBlockedRef.current = true;
    setMicBlocked(true);
    setError(message);
    if (activeRef.current && statusRef.current === 'listening') setStatus('paused');
  };

  /** Sends what the rep has said so far. The words stay on screen until they join the conversation. */
  const flush = () => {
    const text = join(bufferRef.current, sessionFinalRef.current, sessionInterimRef.current);
    if (!text) return;
    void sendTurn(text);
  };

  const spawnRecognition = () => {
    const Ctor = speechRecognitionCtor();
    if (!Ctor || !activeRef.current || !wantListenRef.current) return;
    let rec: any;
    const startedAtMs = Date.now();
    let gotWords = false;
    try {
      rec = new Ctor();
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      // One phrase per session on every phone: continuous mode repeats words on Android and
      // stalls on iPhone. Finished sessions are kept in the buffer, so nothing said is lost.
      rec.continuous = false;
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
      sessionFinalRef.current = finals;
      sessionInterimRef.current = interim;
      publishHeard();
      if (join(bufferRef.current, finals, interim)) {
        gotWords = true;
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
      // Whatever this session heard moves into the buffer, so the next session adds to it.
      bufferRef.current = join(bufferRef.current, sessionFinalRef.current, sessionInterimRef.current);
      sessionFinalRef.current = '';
      sessionInterimRef.current = '';
      publishHeard();
      if (!wantListenRef.current || !activeRef.current) return;
      // Only a session that closed at once and heard nothing counts toward giving up on the mic.
      if (!gotWords && Date.now() - startedAtMs < 400) quickEndsRef.current += 1;
      if (quickEndsRef.current >= 8) {
        blockMic('Voice input is not working on this browser right now. You can type instead.');
        return;
      }
      restartTimer.current = window.setTimeout(spawnRecognition, RESTART_MS + quickEndsRef.current * 200);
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
    clearHeard();
    if (!canListen || micBlockedRef.current || mutedRef.current) {
      setStatus('paused');
      return;
    }
    wantListenRef.current = true;
    setStatus('listening');
    spawnRecognition();
  };

  /** Reads one reply aloud. Sentences can be added while the first ones are already playing. */
  const createSpeech = (): Speech => {
    let resolve: () => void = () => undefined;
    const done = new Promise<void>((r) => {
      resolve = r;
    });
    const enabled = canSpeak && speakerRef.current;
    const synth = enabled ? window.speechSynthesis : null;
    const items: Array<{ text: string; ended: boolean }> = [];
    let closed = false;
    let finished = false;
    let scheduled = false;
    let ready = false;
    let holding = false;
    let started = false;
    let retried = false;
    let attempt = 0;
    let useVoice = true;
    let gateTimer: number | undefined;
    let startTimer: number | undefined;
    let idleTimer: number | undefined;
    let heartbeat: number | undefined;

    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(gateTimer);
      window.clearTimeout(startTimer);
      window.clearTimeout(idleTimer);
      window.clearInterval(heartbeat);
      utterancesRef.current = [];
      if (speechRef.current === api) speechRef.current = null;
      resolve();
    };
    const settle = () => {
      if (closed && items.every((item) => item.ended)) finish();
    };
    // Some browsers never report the end of speech; this keeps the call moving.
    const armIdle = () => {
      window.clearTimeout(idleTimer);
      const waiting = items.reduce((sum, item) => (item.ended ? sum : sum + item.text.length), 0);
      idleTimer = window.setTimeout(finish, Math.max(6000, waiting * 130));
    };
    const block = () => {
      try {
        synth?.cancel();
        cancelledAtRef.current = Date.now();
      } catch {
        // nothing queued
      }
      setAudioBlocked(true);
      finish();
    };

    const utter = (item: { text: string; ended: boolean }) => {
      if (!synth) return;
      const mine = attempt;
      const utterance = new SpeechSynthesisUtterance(item.text);
      const voice = useVoice ? pickVoice(voicesRef.current.length ? voicesRef.current : synth.getVoices() ?? []) : null;
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.voice = null;
        utterance.lang = 'en-US';
      }
      utterance.rate = 1.02;
      utterance.pitch = 1;
      utterance.volume = 1;
      utterance.onstart = () => {
        if (finished || mine !== attempt) return;
        started = true;
        window.clearTimeout(startTimer);
        setAudioBlocked(false);
        armIdle();
      };
      utterance.onend = () => {
        if (finished || mine !== attempt) return;
        item.ended = true;
        armIdle();
        settle();
      };
      utterance.onerror = (event: any) => {
        if (finished || mine !== attempt) return;
        if (event?.error === 'not-allowed') {
          block();
          return;
        }
        item.ended = true;
        settle();
      };
      // Kept in a ref: some browsers drop utterances that nothing points to.
      utterancesRef.current.push(utterance);
      try {
        synth.resume();
        synth.speak(utterance);
      } catch {
        item.ended = true;
        settle();
      }
    };

    const armStart = () => {
      window.clearTimeout(startTimer);
      startTimer = window.setTimeout(() => {
        if (finished || started) return;
        if (retried) {
          block();
          return;
        }
        // No sound yet: try once more with the phone's own default voice.
        retried = true;
        attempt += 1;
        useVoice = false;
        holding = true;
        utterancesRef.current = [];
        try {
          synth?.cancel();
        } catch {
          // nothing queued
        }
        gateTimer = window.setTimeout(() => {
          if (finished) return;
          holding = false;
          items.filter((item) => !item.ended).forEach(utter);
          armStart();
          armIdle();
        }, CANCEL_SETTLE_MS);
      }, START_WATCHDOG_MS);
    };

    const go = () => {
      if (finished) return;
      ready = true;
      if (activeRef.current) setStatus('speaking');
      heartbeat = window.setInterval(() => {
        try {
          synth?.resume();
        } catch {
          // still speaking
        }
      }, HEARTBEAT_MS);
      items.forEach(utter);
      armStart();
      armIdle();
    };

    const api: Speech = {
      done,
      enqueue: (text) => {
        if (finished || !synth) return;
        for (const chunk of splitForSpeech(text)) {
          const item = { text: chunk, ended: false };
          items.push(item);
          if (ready && !holding) {
            utter(item);
            armIdle();
          }
        }
        if (scheduled || items.length === 0) return;
        scheduled = true;
        // Never speak in the same instant as a cancel, and let iPhone release the mic first.
        const earliest = Math.max(
          cancelledAtRef.current + CANCEL_SETTLE_MS,
          micReleasedAtRef.current + (onIOS ? IOS_MIC_RELEASE_MS : 0),
        );
        gateTimer = window.setTimeout(go, Math.max(0, earliest - Date.now()));
      },
      close: () => {
        closed = true;
        if (!synth || items.length === 0) finish();
        else settle();
      },
      stop: finish,
    };
    speechRef.current = api;
    return api;
  };

  async function sendTurn(text: string, finish = false) {
    if (!activeRef.current) return;
    const gen = ++genRef.current;
    abortRef.current?.abort();
    stopListening();
    stopSpeaking();
    setError(null);
    setCaption('');

    // The rep's live words and their place in the conversation swap in the same paint.
    if (!finish) setMessages([...messagesRef.current, { role: 'user', content: text }]);
    clearHeard();
    setStatus('thinking');

    const controller = new AbortController();
    abortRef.current = controller;
    const callMode = modeRef.current;
    const speech = createSpeech();

    // Each finished sentence is spoken as soon as it arrives, not after the whole reply.
    let consumed = 0;
    let queuedAny = false;
    const feed = (soFar: string, last: boolean) => {
      let rest = soFar.slice(consumed);
      for (let next = extractSpeakableSentence(rest); next; next = extractSpeakableSentence(rest)) {
        consumed += rest.length - next.rest.length;
        rest = next.rest;
        const line = stripForSpeech(next.sentence);
        if (line) {
          queuedAny = true;
          speech.enqueue(line);
        }
      }
      if (!last) return;
      consumed = soFar.length;
      const tail = stripForSpeech(rest);
      if (tail) {
        queuedAny = true;
        speech.enqueue(tail);
      }
    };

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
            if (gen !== genRef.current) return;
            setCaption(stripForSpeech(soFar));
            feed(soFar, false);
          },
          onThread: (id) => {
            if (gen === genRef.current) threadRef.current = id;
          },
        },
      );
      if (gen !== genRef.current || !activeRef.current) {
        speech.stop();
        return;
      }

      const reply =
        stripForSpeech(raw) ||
        (finish ? 'No feedback available for this session.' : callMode === 'ask' ? "I don't have that. Ask your manager." : 'Sorry, what was that?');
      feed(raw, true);
      if (!queuedAny) speech.enqueue(reply);
      speech.close();
      lastReplyRef.current = reply;
      // The streaming bubble becomes the saved turn in the same paint.
      setMessages([...messagesRef.current, { role: 'assistant', content: reply, feedback: finish || undefined }]);
      setCaption('');
      if (finish) setFeedbackGiven(true);

      await speech.done;
      if (gen !== genRef.current || !activeRef.current) return;
      if (finish) setStatus('ended');
      else startListening();
    } catch (err) {
      if (gen !== genRef.current || !activeRef.current) {
        speech.stop();
        return;
      }
      stopSpeaking();
      setCaption('');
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
    sessionFinalRef.current = '';
    sessionInterimRef.current = '';
    lastReplyRef.current = '';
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
    setHeardParts(NOTHING_HEARD);
    setCaption('');
    setAudioBlocked(false);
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
    setHeardParts(NOTHING_HEARD);
    setCaption('');
    setAudioBlocked(false);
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
      clearHeard();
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
    if (next) primeSpeech();
    else {
      setAudioBlocked(false);
      if (statusRef.current === 'speaking') stopSpeaking();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Tap to cut in while the reply is being spoken; the mic opens straight away. */
  const interrupt = useCallback(() => {
    if (statusRef.current === 'speaking') stopSpeaking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Sends the rep's words now, without waiting for the pause. */
  const commitTurn = useCallback(() => {
    if (activeRef.current && statusRef.current === 'listening') flush();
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

  /** The phone kept the voice silent. Call it from a tap: sound is switched on and the last reply is read again. */
  const unlockAndReplay = useCallback(() => {
    primeSpeech();
    setAudioBlocked(false);
    if (!speakerRef.current) {
      speakerRef.current = true;
      setSpeakerOn(true);
    }
    const text = lastReplyRef.current;
    const from = statusRef.current;
    if (!activeRef.current || !text || from === 'thinking' || from === 'speaking') return;
    const gen = genRef.current;
    stopListening();
    clearHeard();
    const speech = createSpeech();
    speech.enqueue(text);
    speech.close();
    void speech.done.then(() => {
      if (gen !== genRef.current || !activeRef.current) return;
      if (from === 'ended') setStatus('ended');
      else startListening();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leaving the screen always hangs up: no open mic, no voice still talking.
  useEffect(() => () => halt(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const heard = join(heardParts.final, heardParts.interim);

  return {
    mode,
    status,
    messages,
    heard,
    heardFinal: heardParts.final,
    heardInterim: heardParts.interim,
    caption,
    muted,
    speakerOn,
    micBlocked,
    audioBlocked,
    canListen,
    canSpeak,
    error,
    feedbackGiven,
    canGetFeedback,
    canCommit: status === 'listening' && heard.length > 0,
    startedAt,
    start,
    end,
    switchMode,
    toggleMute,
    toggleSpeaker,
    interrupt,
    commitTurn,
    sendText,
    getFeedback,
    retryMic,
    unlockAndReplay,
  };
}
