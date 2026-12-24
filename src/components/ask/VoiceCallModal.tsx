import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DoorOpen, Mic, MicOff, PhoneOff, Send, Sparkles, Volume2, VolumeX } from 'lucide-react';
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

const tap = 'touch-manipulation select-none';
const roundButton = `${tap} flex h-14 w-14 items-center justify-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00]`;
const bubbleBase = 'max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-snug';
const youBubble = `${bubbleBase} bg-[#FF6A00] text-white`;
const otherBubble = `${bubbleBase} border border-white/[0.07] bg-[#161619] text-white/95`;
const speaker = 'mb-1 block text-[10px] font-semibold uppercase tracking-wide';

/** Full-screen phone call with Ask Trinity or the Door Practice homeowner. */
export default function VoiceCallModal({ initialMode, autoStart = false, onClose }: Props) {
  const { activeVertical } = useWorkspace();
  const call = useVoiceCall({ initialMode, activeVertical });
  const { status, mode, messages } = call;
  const [seconds, setSeconds] = useState(0);
  const [typed, setTyped] = useState('');
  const feedRef = useRef<HTMLDivElement>(null);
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

  const isPractice = mode === 'practice';
  const other = isPractice ? 'Homeowner' : 'Trinity';
  const needsTyping = status !== 'idle' && status !== 'ended' && (!call.canListen || call.micBlocked || call.muted);
  const label = stateLabel(status, call.muted, call.canListen, call.micBlocked);
  const liveReply = (status === 'thinking' || status === 'speaking') && call.caption ? call.caption : '';
  const waiting = status === 'thinking' && !call.caption;
  const hasNotice = Boolean(call.error) || call.audioBlocked || (call.micBlocked && call.canListen) || (!call.canListen && status !== 'idle');

  // The feed follows the conversation: every new word keeps the latest line in view.
  useLayoutEffect(() => {
    const feed = feedRef.current;
    if (feed) feed.scrollTop = feed.scrollHeight;
  }, [messages, call.heardFinal, call.heardInterim, call.caption, status, hasNotice]);

  let hint = '';
  if (status === 'idle') hint = isPractice ? 'The homeowner answers the door, then it is your turn.' : 'Ask anything about the schedule, the team, training or your own pay.';
  else if (status === 'listening' && !call.heard) hint = isPractice ? 'Your turn. Say your line.' : messages.length === 0 ? 'Ask your question.' : 'Go ahead.';
  else if (status === 'paused' && call.muted) hint = 'Your mic is muted.';

  const submitTyped = () => {
    if (!typed.trim()) return;
    call.sendText(typed);
    setTyped('');
  };

  const orbAction = status === 'idle' ? call.start : status === 'speaking' ? call.interrupt : undefined;
  const orbHint = status === 'idle' ? 'Tap to start the call' : status === 'speaking' ? 'Tap to interrupt' : '';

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
                tap,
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

      {/* Orb and what the call is doing right now */}
      <div className="mx-auto flex w-full max-w-xl shrink-0 items-center gap-4 py-4">
        <button
          type="button"
          onClick={orbAction}
          disabled={!orbAction}
          aria-label={orbHint || label}
          data-state={status}
          className={cn(tap, 'vc-orb shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:cursor-default')}
        />
        <div className="min-w-0 flex-1">
          <div
            className={cn(
              'inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold',
              status === 'listening' ? 'border-[#FF6A00]/60 text-[#FF6A00]' : status === 'speaking' ? 'border-white/30 text-white' : 'border-white/10 text-white/70',
            )}
          >
            {status === 'listening' ? (
              <span className="vc-bars" data-live="true" aria-hidden>
                <span /><span /><span /><span />
              </span>
            ) : call.muted || call.micBlocked || !call.canListen ? (
              <MicOff className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <span className={cn('h-2 w-2 rounded-full', status === 'thinking' ? 'vc-pulse bg-[#FF6A00]' : status === 'speaking' ? 'bg-white' : 'bg-white/30')} aria-hidden />
            )}
            <span data-testid="voice-call-state">{label}</span>
          </div>
          <p className="mt-1.5 h-4 truncate text-xs text-white/50">{orbHint || (isPractice ? 'Door Practice with the homeowner' : 'Ask Trinity')}</p>
        </div>
      </div>

      {/* Middle: the conversation, always on screen and following the latest words */}
      <div className="relative mx-auto min-h-0 w-full max-w-xl flex-1">
        <div
          ref={feedRef}
          role="log"
          aria-live="polite"
          aria-label="Conversation"
          className={cn('vc-feed absolute inset-0 flex flex-col gap-2 overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#111113] px-3 pt-3', hasNotice ? 'pb-28' : 'pb-3')}
        >
          <div className="mt-auto" aria-hidden />
          {messages.map((message, index) => (
            <div key={index} className={cn('flex', message.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div className={cn(message.role === 'user' ? youBubble : otherBubble, message.feedback && 'border-[#FF6A00]/40')}>
                {message.role === 'assistant' && <span className={cn(speaker, 'text-[#FF6A00]')}>{message.feedback ? 'Feedback' : other}</span>}
                {message.content === KNOCK ? 'Knock knock' : message.content}
              </div>
            </div>
          ))}

          {/* The rep's words as they are spoken: settled words solid, words still being heard softer. */}
          {call.heard && (
            <div key={messages.length} className="flex justify-end" data-testid="voice-call-live-you">
              <div className={youBubble}>
                <span className={cn(speaker, 'text-white/75')}>You</span>
                {call.heardFinal}
                {call.heardFinal && call.heardInterim ? ' ' : ''}
                {call.heardInterim && <span className="text-white/65">{call.heardInterim}</span>}
              </div>
            </div>
          )}

          {/* The reply as it streams in; it turns into a saved line in the same spot. */}
          {(liveReply || waiting) && (
            <div key={messages.length} className="flex justify-start" data-testid="voice-call-live-reply">
              <div className={otherBubble}>
                <span className={cn(speaker, 'text-[#FF6A00]')}>{other}</span>
                {liveReply || (
                  <span className="vc-dots" aria-label="Thinking">
                    <span /><span /><span />
                  </span>
                )}
              </div>
            </div>
          )}

          {hint && <p className="py-2 text-center text-sm text-white/45">{hint}</p>}
        </div>

        {/* Notices float over the bottom of the feed so nothing else moves. */}
        {hasNotice && (
          <div className="pointer-events-none absolute inset-x-2 bottom-2 flex flex-col items-center gap-2">
            {call.error && (
              <p role="alert" className="pointer-events-auto w-full rounded-xl border border-red-500/30 bg-[#2a0f0f] px-3 py-2 text-center text-sm text-red-200">
                {call.error}
              </p>
            )}
            {call.audioBlocked && (
              <button
                onClick={call.unlockAndReplay}
                className={cn(tap, 'pointer-events-auto flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#FF6A00]/60 bg-[#161619] px-4 text-sm font-semibold text-[#FF6A00]')}
              >
                <Volume2 className="h-4 w-4" aria-hidden />
                Tap to enable sound / Replay
              </button>
            )}
            {call.micBlocked && call.canListen && (
              <button onClick={call.retryMic} className={cn(tap, 'pointer-events-auto min-h-11 rounded-full border border-[#FF6A00]/60 bg-[#161619] px-4 text-sm font-semibold text-[#FF6A00]')}>
                Turn on microphone
              </button>
            )}
            {!call.canListen && status !== 'idle' && (
              <p className="pointer-events-auto w-full rounded-xl border border-white/[0.08] bg-[#161619] px-3 py-2 text-center text-xs text-white/60">
                This browser cannot listen to your voice. Type your side below{call.canSpeak ? ' and the replies are still read aloud' : ''}. Chrome, Edge and Safari support talking.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom: call controls, pinned above the home bar */}
      <div className="mx-auto w-full max-w-xl shrink-0 pt-3">
        {needsTyping && (
          <form
            className="mb-3 flex w-full items-center gap-2"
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
              className="min-h-11 flex-1 rounded-full border border-white/10 bg-white/[0.05] px-4 text-base text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/60"
            />
            <button type="submit" disabled={!typed.trim() || status === 'thinking'} aria-label="Send typed message" className={cn(tap, 'flex h-11 w-11 items-center justify-center rounded-full bg-[#FF6A00] text-white disabled:opacity-40')}>
              <Send className="h-4 w-4" aria-hidden />
            </button>
          </form>
        )}

        {isPractice && (
          <div className="mb-3 flex h-11 items-center justify-center">
            {status === 'ended' ? (
              <button onClick={() => call.switchMode('practice')} className={cn(tap, 'h-11 rounded-full bg-[#FF6A00] px-5 text-sm font-semibold text-white hover:bg-[#FF6A00]/90')}>
                Start new practice
              </button>
            ) : (
              <button
                onClick={call.getFeedback}
                disabled={!call.canGetFeedback}
                className={cn(tap, 'h-11 rounded-full border border-[#FF6A00]/60 px-5 text-sm font-semibold text-[#FF6A00] transition-colors hover:bg-[#FF6A00]/10 disabled:border-white/10 disabled:text-white/30')}
              >
                Get Feedback
              </button>
            )}
          </div>
        )}

        <div className="flex items-start justify-center gap-5">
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
            <button onClick={hangUp} aria-label="End call" className={cn(roundButton, 'border-red-600 bg-red-600 text-white hover:bg-red-500')}>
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
          {/* Send keeps its place at all times so the row never shifts; it lights up once words are heard. */}
          <div className="flex w-16 flex-col items-center gap-1.5">
            <button
              onClick={call.commitTurn}
              disabled={!call.canCommit}
              aria-label="Send now"
              className={cn(roundButton, call.canCommit ? 'border-[#FF6A00] bg-[#FF6A00] text-white' : 'border-white/15 bg-white/[0.06] text-white/70', 'disabled:opacity-35')}
            >
              <Send className="h-5 w-5" aria-hidden />
            </button>
            <span className="text-[11px] text-white/60">Send</span>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
