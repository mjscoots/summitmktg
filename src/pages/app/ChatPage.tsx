import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PenSquare, Search, UserSearch, X } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { CommunityChat } from '@/components/dashboard/CommunityChat';
import { useChatChannels } from '@/hooks/useChatChannels';
import { PeopleSearch } from '@/components/chat/PeopleSearch';
import { ChatList, type ChatFilter } from '@/components/chat/ChatList';
import { ChannelAvatar } from '@/components/chat/ChannelAvatar';
import { ChannelSheet } from '@/components/chat/ChannelSheet';
import { CHAT } from '@/components/chat/chatTheme';
import { NewChatSheet } from '@/components/chat/NewChatSheet';
import { LoadingList } from '@/components/shared/LoadingList';
import { cn } from '@/lib/utils';
import { prefetchRoomCache } from '@/lib/chatCache';

/** Desktop (lg and up) shows the list and the open room side by side. */
function useSplitView() {
  const query = '(min-width: 1024px)';
  const [split, setSplit] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false
  );
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(query);
    const onChange = () => setSplit(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return split;
}

const FILTERS: { key: ChatFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'groups', label: 'Groups' },
  { key: 'direct', label: 'Direct' },
];


export default function ChatPage() {
  const [params, setParams] = useSearchParams();
  const { channels, refresh, loading } = useChatChannels();
  // The open room lives in the address, so a refresh and a shared link both work.
  const openSlug = params.get('room');
  const [searchOpen, setSearchOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [listQuery, setListQuery] = useState('');
  const [filter, setFilter] = useState<ChatFilter>('all');
  const split = useSplitView();
  // A deep link that means "say something" opens the room with the composer ready.
  const [composeOnOpen] = useState(() => params.get('compose') === '1');


  // The main room is read ahead once the list is in, so opening it paints at once.
  const primarySlug = useMemo(
    () => (channels.find((c) => c.slug === 'general') ?? channels[0])?.slug ?? null,
    [channels]
  );
  useEffect(() => {
    if (primarySlug) void prefetchRoomCache(primarySlug);
  }, [primarySlug]);

  const personParam = params.get('person');
  const clearPerson = useCallback(() => {
    const next = new URLSearchParams(params);
    next.delete('person');
    setParams(next, { replace: true });
  }, [params, setParams]);

  // A deep link to a person opens the people search over the list.
  useEffect(() => {
    if (personParam) setSearchOpen(true);
  }, [personParam]);

  const openRoom = useCallback((slug: string) => {
    setSearchOpen(false);
    const current = new URLSearchParams(window.location.search);
    const had = current.get('room');
    const next = new URLSearchParams(current);
    next.set('room', slug);
    // The first room is one step forward from the list. Moving between rooms
    // replaces, so back is always the list rather than every room visited.
    setParams(next, { replace: Boolean(had) });
  }, [setParams]);




  const openDm = useCallback((slug: string) => {
    void refresh();
    openRoom(slug);
  }, [refresh, openRoom]);

  const backToList = useCallback(() => {
    const next = new URLSearchParams(window.location.search);
    next.delete('room');
    setParams(next, { replace: true });
    setMembersOpen(false);
    void refresh();
  }, [refresh, setParams]);


  const active = useMemo(
    () => (openSlug ? channels.find((c) => c.slug === openSlug) || null : null),
    [channels, openSlug]
  );

  const unreadRooms = useMemo(
    () => channels.filter((c) => c.slug !== 'ai-coach' && (c.unread || 0) > 0 && !c.is_muted).length,
    [channels]
  );

  const searchButton = (
    // Dec 16: kept, not rendered. People search opens from the New chat sheet.
    <button
      onClick={() => setSearchOpen((p) => !p)}
      aria-label="Find someone"
      title="Find someone"
      className={cn(
        'flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground',
        searchOpen && 'bg-primary/10 text-foreground'
      )}
    >
      <UserSearch className="h-4 w-4" />
    </button>
  );

  /** The list column: title, search, filter chips, then every chat. */
  const listPane = (
    <div className={cn('flex h-full min-h-0 flex-col overflow-hidden', CHAT.canvas)}>
      <div className="flex flex-shrink-0 items-center gap-2 px-5 pb-1 pt-3">
        <h1 className={cn('flex-1 text-[22px] font-semibold tracking-tight', CHAT.text)}>Chats</h1>
        <button
          onClick={() => setNewOpen(true)}
          aria-label="New chat"
          title="New chat"
          className={cn('flex h-11 w-11 items-center justify-center rounded-full transition-colors', CHAT.iconButton)}
        >
          <PenSquare className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </button>
      </div>

      <div className="flex-shrink-0 space-y-3 px-5 pb-3">
        <div className="relative">
          <Search className={cn('pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2', CHAT.textMuted)} strokeWidth={1.75} />
          <input
            value={listQuery}
            onChange={(e) => setListQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search chats"
            className={cn(
              'h-10 w-full rounded-xl border pl-9 pr-10 text-[15px] placeholder:text-white/35 focus:border-white/20 focus:outline-none [.light_&]:placeholder:text-muted-foreground',
              CHAT.surface, CHAT.border, CHAT.text
            )}
          />
          {listQuery && (
            <button
              onClick={() => setListQuery('')}
              aria-label="Clear search"
              className={cn('absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full', CHAT.textMuted)}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div role="tablist" aria-label="Filter chats" className={cn('flex rounded-xl border p-0.5', CHAT.surface, CHAT.border)}>
          {FILTERS.map((f) => {
            const on = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setFilter(f.key)}
                className={cn(
                  'flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[10px] text-[13px] font-medium transition-colors',
                  on
                    ? 'bg-white/[0.10] text-white [.light_&]:bg-background [.light_&]:text-foreground [.light_&]:shadow-sm'
                    : CHAT.textMuted
                )}
              >
                {f.label}
                {f.key === 'unread' && unreadRooms > 0 && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF6A00]" aria-label={`${unreadRooms} unread`} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {searchOpen && (
        <div className="flex-shrink-0 px-5 pb-3">
          <div className={cn('w-full', !split && 'mx-auto max-w-2xl')}>
            <PeopleSearch onOpenDm={openDm} openPersonId={personParam} onPersonHandled={clearPerson} />
          </div>
        </div>
      )}

      <div className={cn('phone-bar-clear min-h-0 flex-1 overflow-y-auto', split ? 'px-0 pb-4' : 'px-0 pb-24')}>
        {loading ? (
          <div
            data-chat-skeleton="true"
            className={cn('w-full overflow-hidden', !split && 'mx-auto max-w-2xl')}
          >
            <LoadingList rows={6} />
          </div>
        ) : (
          <ChatList
            conversations={channels}
            onOpen={openRoom}
            onMuteChanged={refresh}
            query={listQuery}
            filter={filter}
            activeSlug={openSlug}
            embedded={split}
          />
        )}
      </div>
    </div>
  );

  const roomPane = (() => {
    if (!openSlug) return null;
    const isDm = active?.kind === 'dm';
    const label = active?.label || 'Chat';
    return (
        <div className={cn('flex h-full min-h-0 w-full max-w-full min-w-0 flex-col overflow-hidden', CHAT.canvas)}>
          <div className="min-h-0 min-w-0 w-full max-w-full flex-1">
            <CommunityChat
              channelSlug={openSlug}
              roomLabel={label}
              autoFocusComposer={composeOnOpen}
              onBack={backToList}
              isDm={isDm}
              headerAvatar={
                <ChannelAvatar
                  name={label}
                  coverPath={isDm ? null : active?.cover_image_path}
                  avatarUrl={isDm ? active?.avatar_url : null}
                  size="sm"
                />
              }
              onHeaderTitleClick={() => setMembersOpen(true)}
              composerPlaceholder={`Message ${label}`}
            />
          </div>
          <ChannelSheet
            slug={openSlug}
            open={membersOpen}
            onOpenChange={setMembersOpen}
            onCoverChanged={refresh}
            onRoomDeleted={backToList}
          />
        </div>
    );
  })();

  // Desktop: WhatsApp Web layout, list on the left, the open room on the right.
  if (split) {
    return (
      <AppLayout fullHeight>
        <NewChatSheet open={newOpen} onOpenChange={setNewOpen} onOpenRoom={openDm} />
        <div className="flex h-full min-h-0 overflow-hidden" data-chat-split="true">
          <div className={cn('flex h-full min-h-0 w-[360px] flex-shrink-0 flex-col border-r xl:w-[400px]', CHAT.border)}>
            {listPane}
          </div>
          <div className={cn('min-h-0 min-w-0 flex-1', CHAT.canvas)}>
            {roomPane ?? (
              <div className="flex h-full flex-col items-center justify-center gap-1.5 px-8 text-center">
                <p className={cn('text-[15px] font-semibold', CHAT.text)}>No chat selected</p>
                <p className={cn('max-w-xs text-[13px]', CHAT.textMuted)}>
                  Choose a room or a person on the left, or start a new chat.
                </p>
              </div>
            )}
          </div>
        </div>
      </AppLayout>
    );
  }

  // Phone: one room at a time, back goes to the list.
  if (roomPane) {
    return <AppLayout fullHeight hideMobileHeader hideMobileBottomNav>{roomPane}</AppLayout>;
  }

  // The chat home is the list.
  return (
    <AppLayout fullHeight>
      <NewChatSheet open={newOpen} onOpenChange={setNewOpen} onOpenRoom={openDm} />
      {listPane}
      {/* Dec 16: one new chat control, in the header. The floating button is no longer rendered. */}
    </AppLayout>
  );
}
