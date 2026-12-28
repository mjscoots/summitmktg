import { useState, useRef, useEffect, useCallback, useMemo, DragEvent } from 'react';
import { keepVisibleMembers } from '@/lib/contractVisibility';
import { hideSignedCount } from '@/lib/chatRedact';
import { supabase } from '@/integrations/supabase/client';
import { withArchivedSuffix } from '@/lib/archived';
import { useAuth } from '@/hooks/useAuth';
import { format, isToday, isYesterday, isSameDay } from 'date-fns';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { ChevronDown, Upload } from 'lucide-react';
import { uploadChatFile } from '@/components/dashboard/ChatImageUpload';
import { useTypingIndicator } from '@/hooks/useTypingIndicator';
import { MemberProfileModal } from '@/components/team/MemberProfileModal';
import { TeamMember } from '@/lib/hierarchyUtils';
import { GIF_PREFIX } from './GifPicker';
import { STICKER_PREFIX } from './StickerPicker';
import { ChatBubble } from '@/components/chat/ChatBubble';
import { ChatComposer } from '@/components/chat/ChatComposer';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { MessageContextMenu } from '@/components/chat/MessageContextMenu';
import { SummitLoader } from '@/components/shared/SummitLoader';
import { useChatChannels } from '@/hooks/useChatChannels';
import { AnnouncementCard } from '@/components/chat/AnnouncementCard';
import { IncentiveCard } from '@/components/chat/IncentiveCard';
import { PinnedBar } from '@/components/chat/PinnedBar';

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useChatSkin } from '@/hooks/useChatSkin';
import { parseRoomRows, readRoomCache, writeRoomCache } from '@/lib/chatCache';


interface ChatMessage {
  id: string;
  user_id: string;
  content: string;
  is_ai: boolean;
  created_at: string;
  reply_to: string | null;
  channel: string;
  is_pinned: boolean;
  /** Card kind. 'text' for ordinary messages. */
  kind?: string;
  /** Source record for card kinds. */
  ref_id?: string | null;
  meta?: Record<string, unknown> | null;
  /** Present on rows read through get_channel_messages. */
  reply_sender?: string | null;
  reply_excerpt?: string | null;
  /** Set once the message has been changed. */
  edited_at?: string | null;
}


interface ProfileInfo {
  full_name: string;
  avatar_url: string | null;
  role?: string;
  is_active_now?: boolean;
  team_name?: string | null;
}


interface CommunityChatProps {
  onNewMessage?: () => void;
  /** Conversation to open. When omitted the general channel is used. */
  channelSlug?: string;
  /** Back to the conversation list. */
  onBack?: () => void;
  /** Room name shown in the header, e.g. the caller's own team name. */
  roomLabel?: string;
  /** Hide the back control when this room is the landing surface. */
  hideBack?: boolean;
  /** Header controls, e.g. people search. */
  headerRight?: React.ReactNode;
  /** Cover photo or avatar beside the room name. */
  headerAvatar?: React.ReactNode;
  /** Tap the header name, e.g. to open the members sheet. */
  onHeaderTitleClick?: () => void;
  /** Rendered between the header and the thread. */
  topSlot?: React.ReactNode;
  /** Placeholder for the composer input. */
  composerPlaceholder?: string;
  autoFocusComposer?: boolean;
  /** Direct messages hide sender names on incoming bubbles. */
  isDm?: boolean;
}


function DateSeparator({ date }: { date: Date }) {
  let label = format(date, 'MMMM d, yyyy');
  if (isToday(date)) label = 'Today';
  else if (isYesterday(date)) label = 'Yesterday';
  return (
    <div className="my-4 flex items-center justify-center">
      <span className="rounded-full border border-white/[0.06] bg-[#111113] px-3 py-1 text-[11px] font-medium text-white/45 [.light_&]:border-border [.light_&]:bg-card [.light_&]:text-muted-foreground">{label}</span>
    </div>
  );
}

function SystemMessage({ content }: { content: string }) {
  return (
    <div className="flex items-center justify-center my-3 px-6">
      <span className="text-[11px] text-muted-foreground/30 text-center leading-relaxed italic">{content}</span>
    </div>
  );
}

/** Scheduled Trinity HQ posts, such as the Sunday digest. */
function HqMessage({ content }: { content: string }) {
  return (
    <div className="my-3 flex justify-center px-4">
      <div className="max-w-[85%] rounded-2xl border border-white/[0.07] bg-[#161619] px-4 py-3 [.light_&]:border-border [.light_&]:bg-card">
        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FF6A00]">Trinity HQ</span>
        <span className="block text-[13px] leading-relaxed text-white/85 [.light_&]:text-foreground/80">{hideSignedCount(content)}</span>
      </div>
    </div>
  );
}


/** A message shown before the server confirmed it carries this id prefix. */
const OPTIMISTIC_PREFIX = 'opt-';
const isOptimisticId = (id: string) => id.startsWith(OPTIMISTIC_PREFIX);
/** How long a live row may trail the send and still be taken as the same message. */
const OPTIMISTIC_MATCH_MS = 15_000;
const newClientId = () =>
  (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

const WIN_PREFIX = /^\[\[WIN\|[0-9a-f-]+\]\]/i;
const isWinPost = (content: string) => WIN_PREFIX.test(content);
const stripWinPrefix = (content: string) => content.replace(WIN_PREFIX, '');

const AWARDS_PREFIX = /^\[\[AWARDS\|[0-9-]+\]\]/i;
const isAwardsPost = (content: string) => AWARDS_PREFIX.test(content);

function WinSystemMessage({ content }: { content: string }) {
  return (
    <div className="flex items-center justify-center my-3 px-4">
      <span className="rounded-full border border-amber-400/25 bg-amber-400/[0.07] px-4 py-1.5 text-center text-[12px] font-bold text-amber-200/90">
        {stripWinPrefix(content)}
      </span>
    </div>
  );
}

function AwardsSystemMessage({ content }: { content: string }) {
  const body = content.replace(AWARDS_PREFIX, '');
  const [header, ...lines] = body.split('\n').filter(Boolean);
  return (
    <div className="my-3 px-4">
      <div className="mx-auto max-w-sm rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-4 py-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200/80">Weekly awards</p>
        <p className="mt-0.5 text-[12px] text-amber-100/70">{header}</p>
        <ul className="mt-2 space-y-1">
          {lines.map((l) => (
            <li key={l} className="text-[12px] font-semibold text-amber-200/90">{l}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}


export function CommunityChat({ onNewMessage, channelSlug, onBack, roomLabel, hideBack, headerRight, headerAvatar, onHeaderTitleClick, topSlot, composerPlaceholder, autoFocusComposer, isDm }: CommunityChatProps) {
  const { user, profile, role } = useAuth();
  const { activeVertical } = useWorkspace();
  const [activeChannel, setActiveChannel] = useState(channelSlug || 'general');
  const firstCache = readRoomCache<ChatMessage>(channelSlug || 'general');
  const [messages, setMessages] = useState<ChatMessage[]>(firstCache?.messages ?? []);
  const [loading, setLoading] = useState(!firstCache);
  const [hasMore, setHasMore] = useState(!!firstCache?.hasMore);

  const [loadingOlder, setLoadingOlder] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [profileMap, setProfileMap] = useState<Record<string, ProfileInfo>>(
    (firstCache?.profiles as Record<string, ProfileInfo>) ?? {}
  );
  const profileMapRef = useRef<Record<string, ProfileInfo>>({});

  const [showScrollDown, setShowScrollDown] = useState(false);
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; msgId: string | null }>({ open: false, msgId: null });
  const [contextMenu, setContextMenu] = useState<{ position: { x: number; y: number }; msgId: string } | null>(null);
  // Centralized reactions state: { messageId -> { emoji -> { count, mine } } }
  const [reactionsMap, setReactionsMap] = useState<Record<string, Record<string, { count: number; mine: boolean }>>>({});
  // reaction row id -> what that row was. Realtime strips a DELETE old row to
  // the primary key when RLS is on (measured), even at REPLICA IDENTITY FULL,
  // so a removal can only be applied by looking the id up here.
  const reactionIndexRef = useRef<Record<string, { message_id: string; emoji: string; user_id: string }>>({});
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);

  const containerRef = useRef<HTMLDivElement>(null);
  /** Messages shown before the server confirmed them, keyed by their temporary id. */
  const pendingOptimisticRef = useRef<Map<string, { tempId: string; userId: string; content: string; createdAt: number }>>(new Map());
  /** Confirmed id -> the temporary id it replaced, so the bubble keeps its place in the list instead of remounting. */
  const keyAliasRef = useRef<Map<string, string>>(new Map());
  /** Ids already on screen, so only a message that lands later animates in. */
  const seenIdsRef = useRef<Set<string> | null>(null);
  const settleOptimistic = useCallback((tempId: string, realId: string) => {
    pendingOptimisticRef.current.delete(tempId);
    keyAliasRef.current.set(realId, tempId);
    seenIdsRef.current?.add(realId);
  }, []);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const prependingRef = useRef(false);

  const { typingUsers, handleInputChange: onTyping, stopTyping } = useTypingIndicator(`chat-typing-${activeChannel}`);

  // Read ticks: the newest moment anyone else in this room read it. A live
  // subscription on read receipts flips a sent tick to read without a reload.
  const [readThrough, setReadThrough] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    let timer: number | null = null;
    const load = async () => {
      const { data } = await (supabase as any).rpc('channel_read_mark', { _channel: activeChannel });
      if (cancelled || !data || data.error) return;
      setReadThrough(data.read_through ? new Date(data.read_through).getTime() : null);
    };
    void load();
    const debounced = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => { void load(); }, 500);
    };
    const receipts = supabase
      .channel(`chat-receipts-${activeChannel}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_read_receipts' }, () => { debounced(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_read_state' }, () => { debounced(); })
      .subscribe();
    const onFocus = () => { void load(); };
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('focus', onFocus);
      supabase.removeChannel(receipts);
    };
  }, [activeChannel]);

  const tickFor = useCallback((msg: ChatMessage): 'sent' | 'read' =>
    (readThrough !== null && readThrough >= new Date(msg.created_at).getTime() ? 'read' : 'sent'),
  [readThrough]);

  const isManager = role === 'manager' || role === 'admin' || role === 'owner';
  /** Owner and admin run every room. The database enforces it as well. */
  const canModerate = role === 'admin' || role === 'owner';
  const { channels, markChannelRead } = useChatChannels();
  /**
   * Pass 151 - identity chips run in rooms, not in direct messages. In an
   * industry room the room's own industry chip is skipped.
   */
  const roomVertical = channels.find((c) => c.slug === activeChannel)?.vertical ?? null;
  const showIndustryChips = !isDm;

  const markReadRef = useRef(markChannelRead);
  useEffect(() => { markReadRef.current = markChannelRead; }, [markChannelRead]);

  useEffect(() => { profileMapRef.current = profileMap; }, [profileMap]);
  useEffect(() => { if (channelSlug) setActiveChannel(channelSlug); }, [channelSlug]);

  // The unread count at the moment the room opens, so a "New" divider can be
  // placed before the first message this person has not seen.
  const [unreadOnOpen, setUnreadOnOpen] = useState(0);
  const unreadCapturedRef = useRef<string | null>(null);
  useEffect(() => {
    if (unreadCapturedRef.current === activeChannel) return;
    const count = channels.find((c) => c.slug === activeChannel)?.unread ?? 0;
    if (!channels.length) return;
    unreadCapturedRef.current = activeChannel;
    setUnreadOnOpen(count);
  }, [channels, activeChannel]);

  // Mark the channel being viewed as read - once per channel, per user
  useEffect(() => {
    if (!user) return;
    void markReadRef.current(activeChannel);
  }, [activeChannel, user?.id]);

  const scrollToBottom = useCallback((smooth = true) => {
    const container = containerRef.current;
    if (!container) return;
    // One scroll, on one frame: three of them read as a yank.
    requestAnimationFrame(() => {
      const c = containerRef.current;
      if (c) c.scrollTo({ top: c.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    });
  }, []);


  const atBottomRef = useRef(true);
  const [newBelow, setNewBelow] = useState(0);
  /** The New messages line, so scrolling past it can retire it. */
  const dividerRef = useRef<HTMLDivElement | null>(null);

  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const { scrollTop, scrollHeight, clientHeight } = container;
    const away = scrollHeight - scrollTop - clientHeight > clientHeight;
    atBottomRef.current = scrollHeight - scrollTop - clientHeight <= 120;
    setShowScrollDown(away);
    if (atBottomRef.current) setNewBelow(0);
    // The New messages line goes once the reader has scrolled past it.
    const marker = dividerRef.current;
    if (marker) {
      const top = container.getBoundingClientRect().top;
      if (marker.getBoundingClientRect().bottom < top) setDividerId(null);
    }
  }, []);


  /** Rows from get_channel_messages -> local message + profile + reaction state. */
  const absorbPage = useCallback((rows: any[]) => {
    const { messages: parsed, profiles, reactions } = parseRoomRows(rows);
    setProfileMap((prev) => ({ ...prev, ...profiles }));
    setReactionsMap((prev) => ({ ...prev, ...reactions }));
    // Hydrate the reaction id index for the messages that carry reactions, so a
    // later DELETE (which arrives as { id } only) can be resolved to a tally.
    const withReactions = Object.keys(reactions);
    if (withReactions.length) {
      (async () => {
        const { data } = await supabase
          .from('chat_reactions')
          .select('id, message_id, emoji, user_id')
          .in('message_id', withReactions);
        (data || []).forEach((r: any) => {
          reactionIndexRef.current[r.id] = { message_id: r.message_id, emoji: r.emoji, user_id: r.user_id };
        });
      })();
    }
    return parsed as ChatMessage[];
  }, []);


  // First page for the active channel. A room opened before renders from memory
  // on the first frame and reconciles quietly when the fetch returns.
  useEffect(() => {
    let cancelled = false;
    const cached = readRoomCache<ChatMessage>(activeChannel);
    if (cached) {
      setMessages(cached.messages);
      setHasMore(cached.hasMore);
      setProfileMap((prev) => ({ ...(cached.profiles as Record<string, ProfileInfo>), ...prev }));
      setLoading(false);
    } else {
      setLoading(true);
      setMessages([]);
    }
    (async () => {
      const { data, error } = await (supabase as any).rpc('get_channel_messages', {
        _channel: activeChannel,
        _limit: 50,
      });
      if (cancelled) return;
      if (error || !data || data.error) { setLoading(false); return; }
      const page = absorbPage(data.messages || []);
      setMessages((prev) => {
        // Keep anything newer that arrived live while the fetch was in flight.
        const ids = new Set(page.map((m) => m.id));
        const extra = prev.filter((m) => !ids.has(m.id) && (m.channel || 'general') === activeChannel
          && page.length > 0 && new Date(m.created_at).getTime() > new Date(page[page.length - 1].created_at).getTime());
        return [...page, ...extra];
      });
      setHasMore(!!data.has_more);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [activeChannel, absorbPage]);

  // Hold the open room in memory, newest state wins.
  useEffect(() => {
    if (loading) return;
    writeRoomCache<ChatMessage>(activeChannel, {
      // A message still on its way is never cached: reopening the room must not show it twice.
      messages: messages.filter((m) => (m.channel || 'general') === activeChannel && !isOptimisticId(m.id)),
      hasMore,
      profiles: profileMap,
    });
  }, [activeChannel, messages, hasMore, profileMap, loading]);


  const loadOlder = useCallback(async () => {
    const container = containerRef.current;
    const oldest = messages[0];
    if (!oldest || loadingOlder) return;
    setLoadingOlder(true);
    const prevHeight = container?.scrollHeight ?? 0;
    const { data, error } = await (supabase as any).rpc('get_channel_messages', {
      _channel: activeChannel,
      _before: oldest.created_at,
      _limit: 50,
    });
    if (!error && data && !data.error) {
      const older = absorbPage(data.messages || []);
      prependingRef.current = true;
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...older.filter((m) => !seen.has(m.id)), ...prev];
      });
      setHasMore(!!data.has_more);
      requestAnimationFrame(() => {
        const c = containerRef.current;
        if (c) c.scrollTop = c.scrollHeight - prevHeight;
      });
    }
    setLoadingOlder(false);
  }, [messages, activeChannel, loadingOlder, absorbPage]);

  const messagesRef = useRef<ChatMessage[]>([]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);

  // One subscription per open channel: messages (filtered) + reactions
  useEffect(() => {
    if (!activeChannel) return;
    const channel = supabase
      .channel(`chat-${activeChannel}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `channel=eq.${activeChannel}` }, async (payload) => {
        const row = payload.new as any;
        // One shape for every path: a live row is normalised exactly like a
        // fetched one, with the quoted excerpt taken from the parent we hold.
        const parent = row.reply_to ? messagesRef.current.find((m) => m.id === row.reply_to) : null;
        const newMsg: ChatMessage = {
          id: row.id,
          user_id: row.user_id,
          content: hideSignedCount(row.content),
          is_ai: !!row.is_ai,
          created_at: row.created_at,
          reply_to: row.reply_to ?? null,
          channel: row.channel || 'general',
          is_pinned: row.is_pinned ?? false,
          kind: row.kind || 'text',
          ref_id: row.ref_id ?? null,
          meta: row.meta ?? null,
          reply_sender: parent ? (profileMapRef.current[parent.user_id]?.full_name || null) : null,
          reply_excerpt: parent ? parent.content : null,
          edited_at: row.edited_at ?? null,
        };
        // Our own message coming back: it takes the place of the bubble already on screen.
        let matchedTemp: string | null = null;
        if (!newMsg.is_ai) {
          const now = Date.now();
          const incoming = String(row.content ?? '').trim();
          for (const [tempId, pending] of pendingOptimisticRef.current) {
            if (pending.userId === row.user_id && pending.content === incoming && now - pending.createdAt < OPTIMISTIC_MATCH_MS) {
              matchedTemp = tempId;
              break;
            }
          }
          if (matchedTemp) settleOptimistic(matchedTemp, newMsg.id);
        }
        if (!newMsg.is_ai && !profileMapRef.current[newMsg.user_id]) {
          const { data: p } = await supabase
            .from('profiles')
            .select('user_id, full_name, avatar_url, is_active_now, archived')
            .eq('user_id', newMsg.user_id)
            .maybeSingle();
          if (p) {
            setProfileMap((prev) => ({
              ...prev,
              [p.user_id]: {
                full_name: withArchivedSuffix(p.full_name || '', (p as any).archived),
                avatar_url: p.avatar_url,
                is_active_now: p.is_active_now,
              },
            }));
          }
        }
        const tempId = matchedTemp;
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return tempId ? prev.filter((m) => m.id !== tempId) : prev;
          if (tempId && prev.some((m) => m.id === tempId)) {
            return prev.map((m) => (m.id === tempId
              ? { ...newMsg, reply_sender: newMsg.reply_sender ?? m.reply_sender, reply_excerpt: newMsg.reply_excerpt ?? m.reply_excerpt }
              : m));
          }
          return [...prev, newMsg];
        });

        if (newMsg.user_id !== user?.id) onNewMessage?.();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_messages', filter: `channel=eq.${activeChannel}` }, (payload) => {
        const updated = payload.new as any;
        setMessages((prev) => prev.map((m) => (m.id === updated.id ? { ...m, ...updated, channel: updated.channel || 'general' } : m)));
      })
      // Scoped server side like the INSERT/UPDATE handlers. This only works
      // because chat_messages is REPLICA IDENTITY FULL, so the deleted row
      // carries `channel` and the filter can be evaluated on it.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat_messages', filter: `channel=eq.${activeChannel}` }, (payload) => {
        const gone = payload.old as any;
        if (!gone?.id) return;
        setMessages((prev) => prev.filter((m) => m.id !== gone.id));
      })
      // NOT server side filtered: chat_reactions carries no room column, only
      // message_id, so realtime has nothing to filter a room on. Scoping this
      // properly needs a denormalised `channel` column on chat_reactions.
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_reactions' }, (payload) => {
        const row = payload.new as any;
        const oldRaw = payload.old as any;
        // A DELETE arrives as { id } only, so fall back to the index built from
        // the loaded page and from live INSERTs.
        const old = oldRaw?.message_id ? oldRaw : (oldRaw?.id ? reactionIndexRef.current[oldRaw.id] : null);
        if (row?.id) reactionIndexRef.current[row.id] = { message_id: row.message_id, emoji: row.emoji, user_id: row.user_id };
        const target = row?.message_id || old?.message_id;
        // Only reactions on messages loaded in this channel, and never our own
        // (those are already applied optimistically).
        if (!target || !messagesRef.current.some((m) => m.id === target)) return;
        if ((row?.user_id || old?.user_id) === user?.id) return;
        if (payload.eventType === 'INSERT' && row) {
          setReactionsMap((prev) => {
            const msg = { ...(prev[row.message_id] || {}) };
            const cur = msg[row.emoji];
            msg[row.emoji] = { count: (cur?.count || 0) + 1, mine: cur?.mine || false };
            return { ...prev, [row.message_id]: msg };
          });
        } else if (payload.eventType === 'DELETE' && old) {
          if (oldRaw?.id) delete reactionIndexRef.current[oldRaw.id];
          setReactionsMap((prev) => {
            const msg = { ...(prev[old.message_id] || {}) };
            const cur = msg[old.emoji];
            if (!cur) return prev;
            if (cur.count <= 1) delete msg[old.emoji];
            else msg[old.emoji] = { count: cur.count - 1, mine: cur.mine };
            return { ...prev, [old.message_id]: msg };
          });
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeChannel, user?.id, onNewMessage]);

  const channelMessages = messages.filter(m => (m.channel || 'general') === activeChannel);
  /** What the thread actually draws: event rows render nothing, so they are out. */
  const renderedMessages = useMemo(
    () => channelMessages.filter((m) => m.kind !== 'event'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [messages, activeChannel]
  );

  const messageById = useMemo(() => {
    const map: Record<string, ChatMessage> = {};
    channelMessages.forEach((m) => { map[m.id] = m; });
    return map;
  }, [channelMessages]);

  // Active, non-archived members the composer can @mention
  const [mentionables, setMentionables] = useState<{ user_id: string; full_name: string }[]>([]);
  useEffect(() => {
    (async () => {
      // Only members of the active workspace can be mentioned into its channels.
      const { data } = await (supabase as any).rpc('get_workspace_mentionables');
      setMentionables(
        (await keepVisibleMembers((data || []) as { user_id: string; full_name: string }[]))
          .filter(p => p.full_name && p.user_id && p.user_id !== user?.id)
          .map(p => ({ user_id: p.user_id, full_name: p.full_name }))
      );
    })();
  }, [user?.id, activeVertical]);

  // Team names for the people in view, for the name-row team chip.
  const [teamNames, setTeamNames] = useState<Record<string, string>>({});
  useEffect(() => {
    const ids = Object.keys(profileMap).filter((id) => teamNames[id] === undefined);
    if (ids.length === 0) return;
    (async () => {
      const { data: people } = await supabase.from('profiles').select('user_id, team_id').in('user_id', ids);
      const rows = (people || []) as { user_id: string; team_id: string | null }[];
      const teamIds = Array.from(new Set(rows.map((r) => r.team_id).filter(Boolean))) as string[];
      let labels: Record<string, string> = {};
      if (teamIds.length > 0) {
        const { data: teams } = await supabase.from('teams').select('id, name').in('id', teamIds);
        labels = Object.fromEntries(((teams || []) as { id: string; name: string }[]).map((t) => [t.id, t.name]));
      }
      setTeamNames((prev) => {
        const next = { ...prev };
        ids.forEach((id) => { next[id] = ''; });
        rows.forEach((r) => { next[r.user_id] = (r.team_id && labels[r.team_id]) || ''; });
        return next;
      });
    })();
  }, [profileMap, teamNames]);

  const [justSentId, setJustSentId] = useState<string | null>(null);
  const [dividerId, setDividerId] = useState<string | null>(null);
  const dividerSetRef = useRef<string | null>(null);

  // Place the "New" divider before the first message not yet seen, once per room.
  // It indexes the rows that draw, so it never lands on an invisible event row.
  useEffect(() => {
    if (loading || dividerSetRef.current === activeChannel) return;
    if (unreadCapturedRef.current !== activeChannel || renderedMessages.length === 0) return;
    dividerSetRef.current = activeChannel;
    setDividerId(
      unreadOnOpen > 0 && unreadOnOpen < renderedMessages.length
        ? renderedMessages[renderedMessages.length - unreadOnOpen].id
        : null
    );
  }, [loading, activeChannel, unreadOnOpen, renderedMessages]);



  useEffect(() => {
    if (loading) return;
    if (prependingRef.current) { prependingRef.current = false; return; }
    if (!atBottomRef.current) { setNewBelow((n) => n + 1); return; }
    scrollToBottom(false);
  }, [channelMessages.length, scrollToBottom, loading, activeChannel]);

  const isSameSender = (curr: ChatMessage, prev: ChatMessage | null) => {
    if (!prev || curr.reply_to || curr.is_ai !== prev.is_ai || curr.user_id !== prev.user_id) return false;
    return new Date(curr.created_at).getTime() - new Date(prev.created_at).getTime() < 3 * 60 * 1000;
  };

  const shouldShowTime = (curr: ChatMessage, prev: ChatMessage | null) => {
    if (!prev) return true;
    return new Date(curr.created_at).getTime() - new Date(prev.created_at).getTime() > 10 * 60 * 1000;
  };

  const getProfile = (msg: ChatMessage): ProfileInfo => {
    if (msg.is_ai) return { full_name: 'Trinity AI', avatar_url: null, role: 'bot' };
    // Unknown for a moment: no name rather than the words Team Member.
    const base = profileMap[msg.user_id] || { full_name: '', avatar_url: null };

    return { ...base, team_name: teamNames[msg.user_id] || null };

  };

  const getReactionsForMessage = useCallback((msgId: string) => {
    const msgReactions = reactionsMap[msgId];
    if (!msgReactions) return [];
    return Object.entries(msgReactions).map(([emoji, v]) => ({ emoji, count: v.count, mine: v.mine }));
  }, [reactionsMap]);

  /**
   * The bubble is on screen and the thread is at the bottom before the save
   * starts. Nothing here waits on an earlier send, so messages can be fired one
   * after another.
   */
  const handleSend = async (rawText: string) => {
    const content = rawText.trim();
    if (!content || !user) return;
    stopTyping();
    const quoted = replyingTo;
    // A reply to a message that is itself still on its way is sent without the quote link.
    const currentReplyTo = quoted && !isOptimisticId(quoted.id) ? quoted.id : null;
    setReplyingTo(null);

    const tempId = `${OPTIMISTIC_PREFIX}${newClientId()}`;
    const channel = activeChannel;
    if (!profileMapRef.current[user.id]) {
      const own: ProfileInfo = {
        full_name: profile?.full_name || (user.user_metadata?.full_name as string | undefined) || '',
        avatar_url: profile?.avatar_url ?? null,
      };
      profileMapRef.current = { ...profileMapRef.current, [user.id]: own };
      setProfileMap((prev) => (prev[user.id] ? prev : { ...prev, [user.id]: own }));
    }
    const optimistic: ChatMessage = {
      id: tempId,
      user_id: user.id,
      content,
      created_at: new Date().toISOString(),
      channel,
      is_ai: false,
      is_pinned: false,
      kind: 'text',
      reply_to: currentReplyTo,
      reply_sender: quoted && currentReplyTo ? (getProfile(quoted).full_name || null) : null,
      reply_excerpt: quoted && currentReplyTo ? quoted.content : null,
    };
    pendingOptimisticRef.current.set(tempId, { tempId, userId: user.id, content, createdAt: Date.now() });
    // Our own bubble scales in once and is never treated as an arrival.
    seenIdsRef.current?.add(tempId);
    atBottomRef.current = true;
    setNewBelow(0);
    setJustSentId(tempId);
    window.setTimeout(() => setJustSentId((cur) => (cur === tempId ? null : cur)), 500);
    setMessages((prev) => [...prev, optimistic]);
    requestAnimationFrame(() => {
      const c = containerRef.current;
      if (c) c.scrollTop = c.scrollHeight;
    });

    // Points and mention notifications are handled by an insert trigger.
    const { data: inserted, error } = await supabase.from('chat_messages').insert({
      user_id: user.id, content, is_ai: false, reply_to: currentReplyTo, channel,
    }).select('id, created_at').single();

    if (error || !inserted) {
      console.error('Send error:', error);
      pendingOptimisticRef.current.delete(tempId);
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      toast.error('Failed to send');
      return;
    }
    // The live copy may have swapped the bubble already; either way one bubble is left.
    if (pendingOptimisticRef.current.has(tempId)) settleOptimistic(tempId, inserted.id);
    setMessages((prev) => {
      if (prev.some((m) => m.id === inserted.id)) return prev.filter((m) => m.id !== tempId);
      return prev.map((m) => (m.id === tempId ? { ...m, id: inserted.id, created_at: inserted.created_at } : m));
    });
  };

  const handleEdit = async (msgId: string) => {
    if (!editText.trim()) return;
    const next = editText.trim();
    const { data, error } = await (supabase as any).rpc('edit_chat_message', { _id: msgId, _content: next });
    if (error || data?.error) { toast.error(String(data?.error || 'Failed to edit')); return; }
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, content: next, edited_at: new Date().toISOString() } : m));
    setEditingId(null); setEditText('');
  };

  const handleDelete = async (msgId: string) => {
    const { data, error } = await (supabase as any).rpc('delete_chat_message', { _id: msgId });
    if (error || data?.error) { toast.error(String(data?.error || 'Failed to delete')); return; }
    setMessages(prev => prev.filter(m => m.id !== msgId));
  };

  const handlePin = async (msgId: string) => {
    const msg = messages.find(m => m.id === msgId);
    if (!msg) return;
    const { error } = await supabase.from('chat_messages').update({ is_pinned: !msg.is_pinned }).eq('id', msgId);
    if (error) { toast.error('Failed to pin'); return; }
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, is_pinned: !m.is_pinned } : m));
    toast.success(msg.is_pinned ? 'Unpinned' : 'Pinned');
  };

  const doubleTapGuard = useRef(false);
  const handleDoubleTapReact = async (msgId: string) => {
    handleToggleReaction(msgId, '⛰️');
  };

  const toggleGuard = useRef(false);
  const handleToggleReaction = async (msgId: string, emoji: string) => {
    if (!user || toggleGuard.current) return;
    toggleGuard.current = true;

    const msgReactions = reactionsMap[msgId] || {};
    const hasReacted = !!msgReactions[emoji]?.mine;

    const apply = (add: boolean) => setReactionsMap(prev => {
      const current = { ...(prev[msgId] || {}) };
      const cur = current[emoji];
      if (add) {
        current[emoji] = { count: (cur?.count || 0) + 1, mine: true };
      } else if (cur) {
        if (cur.count <= 1) delete current[emoji];
        else current[emoji] = { count: cur.count - 1, mine: false };
      }
      return { ...prev, [msgId]: current };
    });

    // Optimistic update
    apply(!hasReacted);

    try {
      if (hasReacted) {
        const { data: existing } = await supabase.from('chat_reactions').select('id').eq('message_id', msgId).eq('user_id', user.id).eq('emoji', emoji).maybeSingle();
        if (existing) await supabase.from('chat_reactions').delete().eq('id', existing.id);
      } else {
        await supabase.from('chat_reactions').insert({ message_id: msgId, user_id: user.id, emoji });
      }
    } catch {
      // Rollback on error
      apply(hasReacted);
    } finally {
      toggleGuard.current = false;
    }
  };

  const handleReplyFromHover = (msgId: string) => {
    const msg = channelMessages.find(m => m.id === msgId);
    if (msg) setReplyingTo(msg);
  };

  const handleSendFile = async (content: string) => {
    if (!user) return;
    const { error } = await supabase.from('chat_messages').insert({ user_id: user.id, content, reply_to: replyingTo?.id || null, channel: activeChannel });
    if (error) { toast.error('Failed to send'); return; }
    setReplyingTo(null); scrollToBottom();
  };

  const handleSendVoice = async (content: string) => {
    if (!user) return;
    const { error } = await supabase.from('chat_messages').insert({ user_id: user.id, content, reply_to: replyingTo?.id || null, channel: activeChannel });
    if (error) { toast.error('Failed to send voice note'); return; }
    setReplyingTo(null);
  };

  const handleSendGif = async (gifUrl: string) => {
    if (!user) return false;
    const { error } = await supabase.from('chat_messages').insert({ user_id: user.id, content: `${GIF_PREFIX}${gifUrl}`, reply_to: replyingTo?.id || null, channel: activeChannel });
    if (error) { toast.error('That did not send. Try again.'); return false; }
    setReplyingTo(null); scrollToBottom();
    return true;
  };

  const handleSendSticker = async (sticker: any) => {
    if (!user) return false;
    const { error } = await supabase.from('chat_messages').insert({ user_id: user.id, content: `${STICKER_PREFIX}${sticker.id}`, reply_to: replyingTo?.id || null, channel: activeChannel });
    if (error) { toast.error('That did not send. Try again.'); return false; }
    setReplyingTo(null); scrollToBottom();
    return true;
  };

  const handleCreatePoll = async (question: string, options: string[]) => {
    if (!user) return false;
    // The poll row points at the message, so the message goes first. If the poll
    // row fails, the message is removed again: no Poll line without its poll.
    const { data: msg, error } = await supabase
      .from('chat_messages')
      .insert({ user_id: user.id, content: `Poll: ${question}`, channel: activeChannel })
      .select('id')
      .single();
    if (error || !msg) { toast.error('That did not send. Try again.'); return false; }
    const { error: pollError } = await supabase
      .from('chat_polls')
      .insert({ message_id: msg.id, question, options, created_by: user.id });
    if (pollError) {
      await supabase.from('chat_messages').delete().eq('id', msg.id);
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
      toast.error('That did not send. Try again.');
      return false;
    }
    scrollToBottom();
    return true;
  };


  const handleContextMenu = (e: React.MouseEvent | React.TouchEvent, msgId: string) => {
    let x: number, y: number;
    if ('touches' in e) {
      const touch = e.changedTouches?.[0] || e.touches?.[0];
      if (!touch) return;
      x = touch.clientX; y = touch.clientY;
    } else {
      x = e.clientX; y = e.clientY;
    }
    // A message still on its way has nothing to edit, pin or delete yet.
    if (isOptimisticId(msgId)) return;
    setContextMenu({ position: { x, y }, msgId });
  };

  const handleProfileClick = async (userId: string) => {
    if (!userId) return;
    const [profileRes, roleRes] = await Promise.all([
      supabase.from('profiles').select('id, user_id, full_name, email, phone, status, experience, direct_manager').eq('user_id', userId).maybeSingle(),
      supabase.from('user_roles').select('role').eq('user_id', userId).maybeSingle(),
    ]);
    if (profileRes.data) {
      const p = profileRes.data;
      setSelectedMember({ id: p.id, user_id: p.user_id, full_name: p.full_name, email: p.email, phone: p.phone, status: p.status, experience: p.experience, direct_manager: p.direct_manager, role: (roleRes.data?.role as 'rookie' | 'manager' | 'admin') || 'rookie' });
    }
  };

  // Bubbles are memoised and skip handler identity, so every handler they get
  // runs the room's latest logic through this ref rather than a stale closure.
  const latestHandlers = useRef({ handleProfileClick, handleContextMenu, handleDoubleTapReact, handleToggleReaction, handleReplyFromHover, handleEdit });
  latestHandlers.current = { handleProfileClick, handleContextMenu, handleDoubleTapReact, handleToggleReaction, handleReplyFromHover, handleEdit };
  const bubbleHandlers = useMemo(() => ({
    onProfileClick: (userId: string) => { void latestHandlers.current.handleProfileClick(userId); },
    onContextMenu: (e: React.MouseEvent | React.TouchEvent, msgId: string) => latestHandlers.current.handleContextMenu(e, msgId),
    onDoubleTap: (msgId: string) => { void latestHandlers.current.handleDoubleTapReact(msgId); },
    onToggleReaction: (msgId: string, emoji: string) => { void latestHandlers.current.handleToggleReaction(msgId, emoji); },
    onReply: (msgId: string) => latestHandlers.current.handleReplyFromHover(msgId),
    onEditSave: (msgId: string) => { void latestHandlers.current.handleEdit(msgId); },
  }), []);

  // Pass 162 - the person's own chat look for this room, cosmetic only.
  const skin = useChatSkin(activeChannel);

  // A message that lands while the room is open animates in once.
  const [arrivedIds, setArrivedIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    const ids = channelMessages.map(m => m.id);
    if (seenIdsRef.current === null) {
      seenIdsRef.current = new Set(ids);
      return;
    }
    const fresh = ids.filter(id => !seenIdsRef.current!.has(id));
    if (!fresh.length) return;
    fresh.forEach(id => seenIdsRef.current!.add(id));
    setArrivedIds(prev => {
      const next = new Set(prev);
      fresh.forEach(id => next.add(id));
      return next;
    });
  }, [channelMessages]);
  useEffect(() => {
    seenIdsRef.current = null;
    setArrivedIds(new Set());
  }, [activeChannel]);

  const contextMsg = contextMenu ? messages.find(m => m.id === contextMenu.msgId) : null;
  const pinnedCount = channelMessages.filter(m => m.is_pinned).length;
  /** Latest pinned message surfaces in a collapsible bar so nobody has to scroll for it. */
  // Events live on the Events page and in notifications, never in a chat room.
  const pinnedCard = [...channelMessages].reverse().find(m => m.is_pinned && m.kind !== 'event') || null;



  return (
    <div
      // Dec 24: one obsidian canvas for every room. The text size choice still applies; wallpapers and bubble tints do not.
      className="relative isolate flex h-full min-h-0 w-full max-w-full min-w-0 flex-col overflow-hidden overflow-x-hidden bg-[#0A0A0A] [.light_&]:bg-background"
      style={{ height: '100%', maxHeight: '100%', ['--chat-text' as string]: (skin.style as Record<string, string>)['--chat-text'] }}
      onDragEnter={(e: DragEvent) => { e.preventDefault(); e.stopPropagation(); dragCounter.current++; setIsDragging(true); }}
      onDragOver={(e: DragEvent) => { e.preventDefault(); e.stopPropagation(); }}
      onDragLeave={(e: DragEvent) => { e.preventDefault(); e.stopPropagation(); dragCounter.current--; if (dragCounter.current === 0) setIsDragging(false); }}
      onDrop={async (e: DragEvent) => {
        e.preventDefault(); e.stopPropagation(); dragCounter.current = 0; setIsDragging(false);
        const files = Array.from(e.dataTransfer.files);
        if (!files.length || !user) return;
        for (const file of files) {
          try {
            await uploadChatFile(file, user.id, handleSendFile);
            toast.success(`Uploaded ${file.name}`);
          } catch { toast.error(`Failed to upload ${file.name}`); }
        }
      }}
    >
      {/* Drag overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-50 bg-primary/10 backdrop-blur-sm border-2 border-dashed border-primary/40 rounded-xl flex items-center justify-center">
          <div className="flex flex-col items-center gap-2 text-primary">
            <Upload className="w-10 h-10" />
            <p className="text-sm font-semibold">Drop files to share</p>
          </div>
        </div>
      )}
      {/* Header */}
      <div className="relative z-[1]">
        <ChatHeader
          channelName={roomLabel || channels.find(c => c.slug === activeChannel)?.label || 'Chat'}
          onBack={onBack}
          hideBack={hideBack}
          rightSlot={headerRight}
          avatarSlot={headerAvatar}
          onTitleClick={onHeaderTitleClick}
          pinnedCount={pinnedCount}
          onPinnedClick={() => {
            const pinned = channelMessages.filter(m => m.is_pinned);
            if (pinned.length) document.getElementById(`msg-${pinned[pinned.length - 1].id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }}
        />
        {topSlot}
        {pinnedCard && !isDm && (
          <PinnedBar
            item={{
              id: pinnedCard.id,
              kind: pinnedCard.kind || 'text',
              content: pinnedCard.content,
              ref_id: pinnedCard.ref_id ?? null,
              meta: (pinnedCard.meta as Record<string, unknown>) || null,
            }}
          />
        )}
      </div>


      {/* Messages thread */}
      <div ref={containerRef} onScroll={handleScroll} className="relative z-[1] min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 [-webkit-overflow-scrolling:touch] lg:px-6">
        {loading && (
          <SummitLoader label="Loading messages..." className="py-20" />
        )}

        {!loading && channelMessages.length === 0 && (
          <div className="text-center py-20 px-4">
            <p className="text-[15px] font-semibold text-white/70 [.light_&]:text-foreground">No messages yet</p>
            <p className="mt-1 text-[13px] text-white/45 [.light_&]:text-muted-foreground">Say something to start the conversation.</p>
          </div>
        )}

        {!loading && hasMore && (
          <div className="flex justify-center py-3">
            <button
              onClick={loadOlder}
              disabled={loadingOlder}
              className="min-h-[44px] rounded-full border border-border/60 bg-card px-4 text-[12px] text-muted-foreground transition-colors hover:border-primary/40 disabled:opacity-50"
            >
              {loadingOlder ? 'Loading' : 'Load older'}
            </button>
          </div>
        )}



        {!loading && renderedMessages.map((msg, idx) => {
          const prev = idx > 0 ? renderedMessages[idx - 1] : null;
          const next = idx < renderedMessages.length - 1 ? renderedMessages[idx + 1] : null;

          const showDate = !prev || !isSameDay(new Date(msg.created_at), new Date(prev.created_at));
          const grouped = isSameSender(msg, prev);
          const isLastInGroup = !next || !isSameSender(next, msg);
          const isFirstInGroup = !grouped;
          const showTime = shouldShowTime(msg, prev);
          const own = msg.user_id === user?.id && !msg.is_ai;
          const newDivider = dividerId === msg.id ? (
            <div ref={dividerRef} className="my-2 flex items-center gap-2 px-3">
              <span className="h-px flex-1" style={{ background: 'hsl(var(--workspace-accent) / 0.35)' }} />
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
                style={{
                  background: 'hsl(var(--workspace-accent) / 0.14)',
                  color: 'hsl(var(--workspace-accent))',
                }}
              >
                New messages
              </span>
              <span className="h-px flex-1" style={{ background: 'hsl(var(--workspace-accent) / 0.35)' }} />
            </div>
          ) : null;



          // Events belong on the Events page and in notifications, never in chat.
          if (msg.kind === 'event') return null;

          if (msg.kind === 'announcement' || msg.kind === 'incentive') {
            // A one to one chat is a conversation, nothing else: cards never render here.
            if (isDm) return null;
            const meta = (msg.meta || {}) as Record<string, any>;
            return (
              <div key={msg.id}>
              {newDivider}
                {showDate && <DateSeparator date={new Date(msg.created_at)} />}
                {msg.kind === 'announcement' && (
                  <AnnouncementCard postId={msg.ref_id ?? null} meta={meta} title={msg.content} />
                )}
                {msg.kind === 'incentive' && (
                  <IncentiveCard incentiveId={msg.ref_id ?? null} meta={meta} title={msg.content} />
                )}
              </div>
            );
          }

          if (msg.is_ai && msg.channel !== 'ai-coach') {
            return (
              <div key={msg.id}>
              {newDivider}
                {showDate && <DateSeparator date={new Date(msg.created_at)} />}
                {msg.kind === 'system'
                  ? <HqMessage content={msg.content} />
                  : msg.kind === 'award' || isAwardsPost(msg.content)
                  ? <AwardsSystemMessage content={msg.content} />
                  : msg.kind === 'win' || isWinPost(msg.content)
                    ? <WinSystemMessage content={msg.content} />
                    : <SystemMessage content={msg.content} />}

              </div>
            );
          }


          return (
            <div key={keyAliasRef.current.get(msg.id) ?? msg.id}>
              {newDivider}
              {showDate && <DateSeparator date={new Date(msg.created_at)} />}
              {showTime && !showDate && isFirstInGroup && (
                <div className="flex justify-center my-2">
                  <span className="text-[11px] text-muted-foreground/60">
                    {new Date(msg.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                  </span>
                </div>
              )}
              <ChatBubble
                message={msg}
                isOwn={own}
                hideSenderName={isDm}
                showIndustryChips={showIndustryChips}
                skipIndustry={roomVertical}

                isFirstInGroup={isFirstInGroup}
                isLastInGroup={isLastInGroup}
                showTimestamp={isLastInGroup && !showTime}
                profile={getProfile(msg)}
                profileMap={profileMap}
                parentMessage={msg.reply_to ? (messageById[msg.reply_to] ?? (msg.reply_excerpt ? { id: msg.reply_to, content: msg.reply_excerpt } : null)) : null}
                onProfileClick={bubbleHandlers.onProfileClick}
                onContextMenu={bubbleHandlers.onContextMenu}
                onDoubleTap={bubbleHandlers.onDoubleTap}
                onToggleReaction={bubbleHandlers.onToggleReaction}
                onReply={bubbleHandlers.onReply}
                isEditing={editingId === msg.id}
                editText={editText}
                onEditChange={setEditText}
                onEditSave={() => bubbleHandlers.onEditSave(msg.id)}
                onEditCancel={() => { setEditingId(null); setEditText(''); }}
                reactions={getReactionsForMessage(msg.id)}
                readTick={own ? tickFor(msg) : null}
                justSent={justSentId === msg.id}
                justArrived={arrivedIds.has(msg.id) && justSentId !== msg.id}
                isMenuOpen={contextMenu?.msgId === msg.id}
              />
            </div>
          );
        })}
        <div ref={messagesEndRef} className="h-3" />
      </div>

      {/* One control: back to the newest message, with anything missed on it */}
      {showScrollDown && (
        <div className="scroll-bottom-in absolute bottom-24 left-1/2 z-10 -translate-x-1/2">
          <button
            onClick={() => { setNewBelow(0); scrollToBottom(); }}
            aria-label={newBelow > 0 ? `${newBelow} new below. Jump to the newest.` : 'Jump to the newest message'}
            className="press relative flex h-11 w-11 items-center justify-center rounded-full border border-border/60 bg-card text-muted-foreground shadow-lg transition-colors hover:text-foreground"
          >
            <ChevronDown className="h-4 w-4" />
            {newBelow > 0 && (
              <span
                className="absolute -top-1 right-0 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums"
                style={{
                  background: 'hsl(var(--workspace-accent))',
                  color: 'hsl(var(--primary-foreground))',
                }}
              >
                {newBelow > 99 ? '99+' : newBelow}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Composer - the last row of the room, flush on the bottom edge or the keyboard */}
      <div className='relative z-[1] w-full max-w-full min-w-0 overflow-hidden'>
        <ChatComposer
          onSend={handleSend}
          onSendFile={handleSendFile}
          onSendGif={handleSendGif}
          onSendSticker={handleSendSticker}
          onCreatePoll={handleCreatePoll}
          replyingTo={replyingTo ? { full_name: getProfile(replyingTo).full_name, content: replyingTo.content } : null}
          onCancelReply={() => setReplyingTo(null)}
          onTyping={onTyping}
          typingUsers={typingUsers}
          onSendVoice={handleSendVoice}
          mentionables={mentionables}
          placeholder={composerPlaceholder}
          autoFocus={autoFocusComposer}
        />
      </div>

      {/* Context menu, iOS style: everything behind it steps back */}
      {contextMenu && contextMsg && (
        <div className="msg-menu-backdrop fixed inset-0 z-40" onClick={() => setContextMenu(null)} />
      )}
      {contextMenu && contextMsg && (
        <MessageContextMenu
          messageId={contextMsg.id}
          isOwn={contextMsg.user_id === user?.id}
          isManager={isManager}
          canModerate={canModerate}
          isPinned={contextMsg.is_pinned}
          position={contextMenu.position}
          onClose={() => setContextMenu(null)}
          onReply={() => setReplyingTo(contextMsg)}
          onEdit={() => { setEditingId(contextMsg.id); setEditText(contextMsg.content); }}
          onDelete={() => setDeleteConfirm({ open: true, msgId: contextMsg.id })}
          onPin={() => handlePin(contextMsg.id)}
          onToggleReaction={handleToggleReaction}

          messageContent={contextMsg.content}
        />
      )}

      <MemberProfileModal open={selectedMember !== null} onClose={() => setSelectedMember(null)} member={selectedMember} roster={[]} />

      <AlertDialog open={deleteConfirm.open} onOpenChange={open => !open && setDeleteConfirm({ open: false, msgId: null })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete message?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleteConfirm.msgId) handleDelete(deleteConfirm.msgId); setDeleteConfirm({ open: false, msgId: null }); }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
