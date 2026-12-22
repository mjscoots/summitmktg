import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronUp, DoorOpen, MessageSquareText, Mic, MicOff, PhoneOff, Send, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { KNOCK, useVoiceCall, type VoiceCallMode, type VoiceCallStatus } from '@/hooks/useVoiceCall';
import './voice-call.css';

interface Props {
  initialMode: VoiceCallMode;
  /** True when a tap opened the call. Opened from a link, the rep taps Start call first. */
  autoStart?: boolean;
  onClose: () => void;
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

function stateLabel(status: VoiceCallStatus, muted: boolean, canListen: boolean, micBlocked: boolean) {
  if (status === 'listening') return 'Listening';
  if (status === 'thinking') return 'Thinking';
  if (status === 'speaking') return 'Speaking';
  if (status === 'ended') return 'Practice ended';
  if (status === 'idle') return 'Ready';
  if (muted) return 'Mic muted';
  if (!canListen || micBlocked) return 'Type to talk';
  return 'On hold';
}

/** Full-screen phone call with Ask Trinity or the Door Practice homeowner. */
export default function VoiceCallModal({ initialMode, autoStart = false, onClose }: Props) {
  const { activeVertical } = useWorkspace();
  const call = useVoiceCall({ initialMode, activeVertical });
  const { status, mode, messages } = call;
  const [seconds, setSeconds] = useState(0);
  const [showTranscript, setShowTranscript] = useState(false);
  const [typed, setTyped] = useState('');
  const transcriptEnd = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (autoStart) call.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!call.startedAt) {
      setSeconds(0);
      return;
    }
    const tick = () => setSeconds(Math.max(0, Math.floor((Date.now() - call.startedAt!) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [call.startedAt]);

  const hangUp = () => {
    call.end();
    closeRef.current();
  };

  // The page behind stays put while the call is up; Escape hangs up.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hangUp();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (showTranscript) transcriptEnd.current?.scrollIntoView({ block: 'end' });
  }, [messages, showTranscript]);

  const isPractice = mode === 'practice';
  const other = isPractice ? 'Homeowner' : 'Trinity';
  const needsTyping = status !== 'idle' && status !== 'ended' && (!call.canListen || call.micBlocked || call.muted);
  const label = stateLabel(status, call.muted, call.canListen, call.micBlocked);

  // One live caption line: the rep's words while they talk, the reply otherwise.
  let captionWho = '';
  let captionText = '';
  if (status === 'listening') {
    captionWho = call.heard ? 'You' : '';
    captionText = call.heard || (isPractice ? 'Your turn. Say your line.' : messages.length === 0 ? 'Ask your question.' : 'Go ahead.');
  } else if (status === 'thinking') {
    captionWho = call.caption ? other : '';
    captionText = call.caption;
  } else if (status === 'speaking' || status === 'ended') {
    captionWho = status === 'ended' ? 'Feedback' : other;
    captionText = call.caption;
  } else if (status === 'paused') {
    captionWho = call.caption ? other : '';
    captionText = call.caption || (call.muted ? 'Your mic is muted.' : '');
  } else {
    captionText = isPractice ? 'The homeowner answers the door, then it is your turn.' : 'Ask anything about the schedule, the team, training or your own pay.';
  }

  const submitTyped = () => {
    if (!typed.trim()) return;
    call.sendText(typed);
    setTyped('');
  };

  const orbAction = status === 'idle' ? call.start : status === 'speaking' ? call.interrupt : undefined;
  const orbHint = status === 'idle' ? 'Tap to start the call' : status === 'speaking' ? 'Tap to interrupt' : '';

  const roundButton = 'flex h-14 w-14 items-center justify-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00]';

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Voice call" className="vc-screen fixed inset-0 z-[200] flex flex-col text-white">
      {/* Top: who you are talking to, and the call clock */}
      <div className="flex shrink-0 items-center justify-between gap-3">
        <div role="tablist" aria-label="Call mode" className="inline-flex rounded-full border border-white/10 bg-white/[0.04] p-1">
          {([['ask', 'Ask Trinity', Sparkles], ['practice', 'Door Practice', DoorOpen]] as const).map(([key, name, Icon]) => (
            <button
              key={key}
              role="tab"
              aria-selected={mode === key}
              disabled={status === 'thinking'}
              onClick={() => mode !== key && call.switchMode(key)}
              className={cn(
                'flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors disabled:opacity-50',
                mode === key ? 'bg-[#FF6A00] text-white' : 'text-white/60 hover:text-white',
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-sm tabular-nums text-white/80" aria-label="Call time">
          <span className={cn('h-2 w-2 rounded-full', call.startedAt ? 'bg-[#FF6A00]' : 'bg-white/25')} aria-hidden />
          <span role="timer">{clock(seconds)}</span>
        </div>
      </div>

      {/* Middle: orb, state, captions, transcript */}
      <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col items-center overflow-y-auto pt-6">
        <div className="flex shrink-0 flex-col items-center">
          <button
            type="button"
            onClick={orbAction}
            disabled={!orbAction}
            aria-label={orbHint || label}
            data-state={status}
            className="vc-orb focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:cursor-default"
          />
          <p className="mt-7 text-lg font-semibold" data-testid="voice-call-state">{label}</p>
          <p className="mt-1 h-5 text-xs text-white/50">{orbHint}</p>

          <div
            className={cn(
              'mt-3 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium',
              status === 'listening' ? 'border-[#FF6A00]/50 text-[#FF6A00]' : 'border-white/10 text-white/50',
            )}
          >
            {call.muted || call.micBlocked || !call.canListen ? <MicOff className="h-3.5 w-3.5" aria-hidden /> : <Mic className="h-3.5 w-3.5" aria-hidden />}
            <span className="vc-bars" data-live={status === 'listening'} aria-hidden>
              <span /><span /><span /><span />
            </span>
            <span>
              {!call.canListen ? 'Voice input not supported' : call.micBlocked ? 'Mic off' : call.muted ? 'Muted' : status === 'listening' ? 'Mic live' : 'Mic waiting'}
            </span>
          </div>
        </div>

        <div aria-live="polite" className="mt-6 min-h-[4.5rem] w-full shrink-0 px-2 text-center">
          {captionWho && <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#FF6A00]">{captionWho}</p>}
          <p className={cn('text-base leading-relaxed', status === 'listening' && !call.heard ? 'text-white/45' : 'text-white/90')}>{captionText}</p>
        </div>

        {call.error && (
          <p role="alert" className="mt-2 w-full shrink-0 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-center text-sm text-red-200">
            {call.error}
          </p>
        )}

        {!call.canListen && status !== 'idle' && (
          <p className="mt-2 w-full shrink-0 text-center text-xs text-white/55">
            This browser cannot listen to your voice. Type your side below{call.canSpeak ? ' and the replies are still read aloud' : ''}. Chrome, Edge and Safari support talking.
          </p>
        )}
        {call.micBlocked && call.canListen && (
          <button onClick={call.retryMic} className="mt-2 min-h-11 shrink-0 rounded-full border border-[#FF6A00]/50 px-4 text-sm font-semibold text-[#FF6A00] hover:bg-[#FF6A00]/10">
            Turn on microphone
          </button>
        )}

        {needsTyping && (
          <form
            className="mt-3 flex w-full shrink-0 items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              submitTyped();
            }}
          >
            <input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              aria-label="Type your message"
              placeholder={isPractice ? 'Type what you would say at the door' : 'Type your question'}
              maxLength={4000}
              className="min-h-11 flex-1 rounded-full border border-white/10 bg-white/[0.05] px-4 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/60"
            />
            <button type="submit" disabled={!typed.trim() || status === 'thinking'} aria-label="Send" className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FF6A00] text-white disabled:opacity-40">
              <Send className="h-4 w-4" aria-hidden />
            </button>
          </form>
        )}

        {status === 'ended' && (
          <button onClick={() => call.switchMode('practice')} className="mt-4 min-h-11 shrink-0 rounded-full bg-[#FF6A00] px-5 text-sm font-semibold text-white hover:bg-[#FF6A00]/90">
            Start new practice
          </button>
        )}

        <div className="mt-5 w-full shrink-0 pb-4">
          <button
            type="button"
            onClick={() => setShowTranscript((open) => !open)}
            aria-expanded={showTranscript}
            aria-controls="voice-call-transcript"
            className="mx-auto flex min-h-11 items-center gap-2 rounded-full px-4 text-xs font-semibold text-white/60 hover:text-white"
          >
            <MessageSquareText className="h-4 w-4" aria-hidden />
            {showTranscript ? 'Hide transcript' : 'Show transcript'}
            {showTranscript ? <ChevronDown className="h-4 w-4" aria-hidden /> : <ChevronUp className="h-4 w-4" aria-hidden />}
          </button>
          {showTranscript && (
            <div id="voice-call-transcript" className="mt-2 max-h-[38vh] space-y-2 overflow-y-auto rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3 text-left">
              {messages.length === 0 && <p className="py-3 text-center text-xs text-white/45">Nothing said yet.</p>}
              {messages.map((message, index) => (
                <div key={index} className={cn('flex', message.role === 'user' ? 'justify-end' : 'justify-start')}>
                  <div
                    className={cn(
                      'max-w-[85%] rounded-2xl px-3 py-2 text-sm',
                      message.role === 'user' ? 'bg-[#FF6A00] text-white' : message.feedback ? 'border border-[#FF6A00]/40 bg-white/[0.04]' : 'border border-white/[0.08] bg-white/[0.04]',
                    )}
                  >
                    {message.feedback && <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#FF6A00]">Feedback</div>}
                    {message.content === KNOCK ? 'Knock knock' : message.content}
                  </div>
                </div>
              ))}
              <div ref={transcriptEnd} />
            </div>
          )}
        </div>
      </div>

      {/* Bottom: call controls */}
      <div className="mx-auto w-full max-w-xl shrink-0 pt-3">
        {isPractice && status !== 'ended' && (
          <button
            onClick={call.getFeedback}
            disabled={!call.canGetFeedback}
            className="mx-auto mb-4 flex min-h-11 items-center justify-center rounded-full border border-[#FF6A00]/60 px-5 text-sm font-semibold text-[#FF6A00] transition-colors hover:bg-[#FF6A00]/10 disabled:border-white/10 disabled:text-white/30"
          >
            Get Feedback
          </button>
        )}
        <div className="flex items-start justify-center gap-7">
          <div className="flex w-16 flex-col items-center gap-1.5">
            <button
              onClick={call.toggleMute}
              disabled={!call.canListen}
              aria-pressed={call.muted}
              aria-label={call.muted ? 'Unmute mic' : 'Mute mic'}
              className={cn(roundButton, call.muted ? 'border-white bg-white text-[#0D0A08]' : 'border-white/15 bg-white/[0.06] text-white hover:bg-white/10', 'disabled:opacity-35')}
            >
              {call.muted ? <MicOff className="h-5 w-5" aria-hidden /> : <Mic className="h-5 w-5" aria-hidden />}
            </button>
            <span className="text-[11px] text-white/60">{call.muted ? 'Unmute' : 'Mute'}</span>
          </div>
          <div className="flex w-16 flex-col items-center gap-1.5">
            <button onClick={hangUp} aria-label="End call" className={cn(roundButton, 'h-16 w-16 border-red-600 bg-red-600 text-white hover:bg-red-500')}>
              <PhoneOff className="h-6 w-6" aria-hidden />
            </button>
            <span className="text-[11px] text-white/60">End call</span>
          </div>
          <div className="flex w-16 flex-col items-center gap-1.5">
            <button
              onClick={call.toggleSpeaker}
              disabled={!call.canSpeak}
              aria-pressed={call.speakerOn}
              aria-label={call.speakerOn ? 'Turn speaker off' : 'Turn speaker on'}
              className={cn(roundButton, call.speakerOn && call.canSpeak ? 'border-[#FF6A00]/60 bg-[#FF6A00]/15 text-[#FF6A00]' : 'border-white/15 bg-white/[0.06] text-white/70 hover:bg-white/10', 'disabled:opacity-35')}
            >
              {call.speakerOn && call.canSpeak ? <Volume2 className="h-5 w-5" aria-hidden /> : <VolumeX className="h-5 w-5" aria-hidden />}
            </button>
            <span className="text-[11px] text-white/60">Speaker</span>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
