import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, ChevronRight, Pin, PinOff, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { format, isToday, isYesterday } from 'date-fns';
import { ChannelAvatar } from '@/components/chat/ChannelAvatar';
import { hideSignedCount } from '@/lib/chatRedact';
import type { ChatConversation } from '@/hooks/useChatChannels';
import { cn } from '@/lib/utils';
import { CHAT } from '@/components/chat/chatTheme';
import { useWorkspace } from '@/contexts/WorkspaceContext';

const firstName = (name?: string | null) => (name || '').trim().split(/\s+/)[0] || '';

/** Plain words for an attachment, so the list never shows a raw prefix. */
function previewText(row: ChatConversation): string {
  const body = hideSignedCount(row.last_content || '').trim();
  if (!body) return 'No messages yet';
  if (body.startsWith('img:')) return 'Photo';
  if (body.startsWith('imgs:')) {
    try {
      const list = JSON.parse(body.slice('imgs:'.length));
      const n = Array.isArray(list) ? list.length : 0;
      return n > 1 ? `${n} photos` : 'Photo';
    } catch {
      return 'Photo';
    }
  }
  if (body.startsWith('video:')) return 'Video';
  if (body.startsWith('file:')) return 'File';
  if (body.startsWith('gif:')) return 'GIF';
  if (body.startsWith('sticker:')) return 'Sticker';
  if (body.startsWith('voice:')) return 'Voice note';
  if (/^\[\[WIN\|/i.test(body)) return body.replace(/^\[\[WIN\|[0-9a-f-]+\]\]/i, '').trim();
  if (/^\[\[AWARDS\|/i.test(body)) return 'Weekly awards';
  return body.replace(/^\p{Extended_Pictographic}\s*(?=Poll:)/u, '').replace(/\s+/g, ' ');
}

function stamp(at: string | null): string {
  if (!at) return '';
  const date = new Date(at);
  if (isToday(date)) return format(date, 'h:mm a');
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'MMM d');
}

/**
 * One conversation row. Swiping left reveals mute and pin, both with a
 * server side writer scoped to the caller's own row.
 */
function ConversationRow({
  row,
  onOpen,
  onMuteChanged,
  active = false,
}: {
  row: ChatConversation;
  onOpen: (slug: string) => void;
  onMuteChanged?: () => void;
  /** This room is open in the right pane (desktop split view). */
  active?: boolean;
}) {
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const startX = useRef<number | null>(null);
  const sender = firstName(row.last_sender);
  const preview = previewText(row);
  const muted = Boolean(row.is_muted);
  const pinnedRow = Boolean(row.is_pinned);
  const loud = row.unread > 0 && !muted;

  const toggleMute = async () => {
    if (busy) return;
    setBusy(true);
    const { error } = await (supabase as any).rpc('set_channel_mute', { _slug: row.slug, _muted: !muted });
    setBusy(false);
    if (error) {
      toast.error('That did not save. Try again.');
      return;
    }
    setRevealed(false);
    onMuteChanged?.();
  };

  const togglePin = async () => {
    if (busy || !row.channel_id) return;
    setBusy(true);
    const { error } = await (supabase as any).rpc('set_channel_pin', {
      _channel_id: row.channel_id,
      _pinned: !pinnedRow,
    });
    setBusy(false);
    if (error) {
      toast.error('That did not save. Try again.');
      return;
    }
    setRevealed(false);
    onMuteChanged?.();
  };

  const actionWidth = row.channel_id ? 176 : 88;

  return (
    <li className="relative overflow-hidden">
      <div className="absolute inset-y-0 right-0 flex items-stretch">
        <button
          type="button"
          onClick={toggleMute}
          disabled={busy}
          aria-label={muted ? `Unmute ${row.label}` : `Mute ${row.label}`}
          className="flex min-h-11 w-[88px] flex-col items-center justify-center gap-1 bg-[#161619] text-[11px] font-medium text-white/60 [.light_&]:bg-muted [.light_&]:text-muted-foreground"
        >
          {muted ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
          {muted ? 'Unmute' : 'Mute'}
        </button>
        {row.channel_id && (
          <button
            type="button"
            onClick={togglePin}
            disabled={busy}
            aria-label={pinnedRow ? `Unpin ${row.label}` : `Pin ${row.label}`}
            className="flex min-h-11 w-[88px] flex-col items-center justify-center gap-1 border-l border-white/[0.06] bg-[#1C1C20] text-[11px] font-medium text-white [.light_&]:border-border [.light_&]:bg-card [.light_&]:text-foreground"
          >
            {pinnedRow ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
            {pinnedRow ? 'Unpin' : 'Pin'}
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={() => (revealed ? setRevealed(false) : onOpen(row.slug))}
        onTouchStart={(e) => { startX.current = e.touches[0]?.clientX ?? null; }}
        onTouchEnd={(e) => {
          const from = startX.current;
          startX.current = null;
          const to = e.changedTouches[0]?.clientX;
          if (from == null || to == null) return;
          if (from - to > 48) setRevealed(true);
          if (to - from > 48) setRevealed(false);
        }}
        className={cn(
          'relative flex min-h-[64px] w-full items-center gap-3 px-5 py-2.5 text-left transition-[transform,background-color] duration-200',
          CHAT.canvas, CHAT.rowHover,
          active && CHAT.rowActive
        )}
        aria-current={active ? 'true' : undefined}
        style={revealed ? { transform: `translateX(-${actionWidth}px)` } : undefined}
      >
        <ChannelAvatar
          name={row.label}
          coverPath={row.kind === 'dm' ? null : row.cover_image_path}
          avatarUrl={row.kind === 'dm' ? row.avatar_url : null}
          online={row.kind === 'dm' && Boolean(row.other_is_active)}
          size="sm"
        />

        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className={cn('min-w-0 flex-1 truncate text-[15px] leading-5', loud ? 'font-semibold' : 'font-medium', CHAT.text)}>
              {row.label}
            </span>
            <span className={cn('flex-shrink-0 text-[12px] tabular-nums', loud ? 'text-[#FF6A00]' : CHAT.textMuted)}>
              {stamp(row.last_at)}
            </span>
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span
              className={cn(
                'min-w-0 flex-1 truncate text-[13px] leading-5',
                loud ? 'text-white/80 [.light_&]:text-foreground' : CHAT.textMuted
              )}
            >
              {row.last_content && sender && row.kind !== 'dm' ? `${sender}: ${preview}` : preview}
            </span>
            {row.is_pinned && <Pin className={cn('h-3 w-3 flex-shrink-0', CHAT.textMuted)} strokeWidth={1.75} />}
            {muted && <BellOff className={cn('h-3 w-3 flex-shrink-0', CHAT.textMuted)} strokeWidth={1.75} />}
            {loud && (
              <span
                className="h-2 w-2 flex-shrink-0 rounded-full bg-[#FF6A00]"
                aria-label={`${row.unread > 99 ? '99+' : row.unread} unread`}
              />
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

/**
 * The chat home: every room and direct message as one row, newest talk first.
 * The list is the navigation, so there is no room strip anywhere.
 */
export type ChatFilter = 'all' | 'unread' | 'groups' | 'direct';

export function ChatList({
  conversations,
  onOpen,
  onMuteChanged,
  query = '',
  filter = 'all',
  activeSlug = null,
  embedded = false,
}: {
  conversations: ChatConversation[];
  onOpen: (slug: string) => void;
  /** Refresh the list after a row level change. */
  onMuteChanged?: () => void;
  /** Search text typed above the list; matches the room or person name. */
  query?: string;
  /** WhatsApp style chips above the list. */
  filter?: ChatFilter;
  /** The room open in the right pane on desktop. */
  activeSlug?: string | null;
  /** Inside the desktop split pane: no outer card, full width. */
  embedded?: boolean;
}) {
  const navigate = useNavigate();
  const { activeVertical, switchWorkspace } = useWorkspace();

  const mine = useMemo(
    () =>
      conversations.filter(
        (c) => c.kind === 'dm' || !c.vertical || c.vertical === (activeVertical || 'Pest')
      ),
    [conversations, activeVertical]
  );

  /** Rooms in another workspace stay counted, collapsed into one line each. */
  const elsewhere = useMemo(() => {
    const tally = new Map<string, number>();
    conversations.forEach((c) => {
      if (c.kind === 'dm' || !c.vertical) return;
      if (c.vertical === (activeVertical || 'Pest')) return;
      if (c.is_muted) return;
      tally.set(c.vertical, (tally.get(c.vertical) || 0) + (c.unread || 0));
    });
    return [...tally.entries()].filter(([, n]) => n > 0).sort((a, b) => a[0].localeCompare(b[0]));
  }, [conversations, activeVertical]);

  const rows = useMemo(
    () =>
      [...mine]
        .filter((c) => c.slug !== 'ai-coach')
        .filter((c) => {
          if (filter === 'unread') return (c.unread || 0) > 0;
          if (filter === 'groups') return c.kind !== 'dm';
          if (filter === 'direct') return c.kind === 'dm';
          return true;
        })
        .filter((c) => {
          const q = query.trim().toLowerCase();
          if (!q) return true;
          return (c.label || '').toLowerCase().includes(q) || (c.last_sender || '').toLowerCase().includes(q);
        })
        .sort((a, b) => {
          const at = a.last_at ? new Date(a.last_at).getTime() : 0;
          const bt = b.last_at ? new Date(b.last_at).getTime() : 0;
          if (bt !== at) return bt - at;
          return a.label.localeCompare(b.label);
        }),
    [mine, filter, query]
  );

  const pinned = useMemo(() => rows.filter((r) => r.is_pinned), [rows]);
  const rest = useMemo(() => rows.filter((r) => !r.is_pinned), [rows]);

  return (
    <div className={cn('w-full', !embedded && 'mx-auto max-w-2xl')}>
      <ul className={cn('divide-y overflow-hidden', CHAT.divide, CHAT.canvas)}>
        {pinned.length > 0 && (
          <li className={cn('px-5 pb-1 pt-2.5 text-[11px] font-medium uppercase tracking-[0.08em]', CHAT.textMuted)}>
            Pinned
          </li>
        )}
        {pinned.map((row) => (
          <ConversationRow key={row.slug} row={row} onOpen={onOpen} onMuteChanged={onMuteChanged} active={row.slug === activeSlug} />
        ))}
        {rest.map((row) => (
          <ConversationRow key={row.slug} row={row} onOpen={onOpen} onMuteChanged={onMuteChanged} active={row.slug === activeSlug} />
        ))}



        {elsewhere.map(([vertical, unread]) => (
          <li key={`elsewhere-${vertical}`}>
            <button
              type="button"
              onClick={() => switchWorkspace(vertical)}
              className={cn('flex min-h-[64px] w-full items-center gap-3 px-5 py-2.5 text-left transition-colors', CHAT.rowHover)}
            >
              <span className={cn('min-w-0 flex-1 truncate text-[13px]', CHAT.textMuted)}>
                {unread} unread in {vertical}. Switch workspace to read it.
              </span>
              <ChevronRight className={cn('h-4 w-4 flex-shrink-0', CHAT.textMuted)} />
            </button>
          </li>
        ))}

        {rows.length === 0 && (
          <li className={cn('px-5 py-10 text-center text-[13px]', CHAT.textMuted)}>
            {query.trim() || filter !== 'all' ? 'No chats match.' : 'No conversations yet.'}
          </li>
        )}

        <li>
          <button
            type="button"
            onClick={() => navigate('/app/ask')}
            className={cn('flex min-h-[64px] w-full items-center gap-3 px-5 py-2.5 text-left transition-colors', CHAT.rowHover)}
          >
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-[#18181C] text-white/80 [.light_&]:border-border [.light_&]:bg-muted [.light_&]:text-foreground/80">
              <Sparkles className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block truncate text-[15px] font-medium leading-5', CHAT.text)}>Ask Trinity</span>
              <span className={cn('block truncate text-[13px] leading-5', CHAT.textMuted)}>
                Answers about events, pay, training and people
              </span>
            </span>
            <ChevronRight className={cn('h-4 w-4 flex-shrink-0', CHAT.textMuted)} />
          </button>
        </li>
      </ul>
    </div>
  );
}

export default ChatList;
