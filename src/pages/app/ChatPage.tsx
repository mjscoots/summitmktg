import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MessageCircle, MessageSquarePlus, Search, UserSearch, X } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { CommunityChat } from '@/components/dashboard/CommunityChat';
import { useChatChannels } from '@/hooks/useChatChannels';
import { PeopleSearch } from '@/components/chat/PeopleSearch';
import { ChatList, type ChatFilter } from '@/components/chat/ChatList';
import { ChannelAvatar } from '@/components/chat/ChannelAvatar';
import { ChannelSheet } from '@/components/chat/ChannelSheet';
import { KnockingNow } from '@/components/chat/KnockingNow';
import { NewChatSheet } from '@/components/chat/NewChatSheet';
import { LoadingList } from '@/components/shared/LoadingList';
import { cn } from '@/lib/utils';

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
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex flex-shrink-0 items-center gap-2 bg-background px-5 pt-3 pb-2">
        <h1 className="flex-1 text-[20px] font-bold tracking-tight">Chats</h1>
        <button
          onClick={() => setNewOpen(true)}
          aria-label="New chat"
          title="New chat"
          className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground"
        >
          <MessageSquarePlus className="h-4 w-4" />
        </button>
        {searchButton}
      </div>

      <div className="flex-shrink-0 space-y-2.5 px-5 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={listQuery}
            onChange={(e) => setListQuery(e.target.value)}
            placeholder="Search chats"
            aria-label="Search chats"
            className="h-11 w-full rounded-full border border-border/60 bg-card pl-10 pr-10 text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
          {listQuery && (
            <button
              onClick={() => setListQuery('')}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Filter chats">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                'inline-flex min-h-9 flex-shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors',
                filter === f.key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card text-muted-foreground hover:text-foreground border border-border/60'
              )}
            >
              {f.label}
              {f.key === 'unread' && unreadRooms > 0 && (
                <span
                  className={cn(
                    'rounded-full px-1.5 text-[11px] tabular-nums',
                    filter === f.key ? 'bg-primary-foreground/20' : 'bg-primary/15 text-primary'
                  )}
                >
                  {unreadRooms}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {searchOpen && (
        <div className="flex-shrink-0 px-5 pb-3">
          <div className={cn('w-full', !split && 'mx-auto max-w-2xl')}>
            <PeopleSearch onOpenDm={openDm} openPersonId={personParam} onPersonHandled={clearPerson} />
          </div>
        </div>
      )}

      <div className={cn('phone-bar-clear min-h-0 flex-1 overflow-y-auto', split ? 'px-0 pb-4' : 'px-5 pb-24')}>
        {loading ? (
          <div
            data-chat-skeleton="true"
            className={cn('w-full overflow-hidden bg-card', !split && 'mx-auto max-w-2xl rounded-2xl border border-border/60')}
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
        <div className="flex h-full min-h-0 flex-col overflow-hidden">
          <div className="min-h-0 flex-1">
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
              topSlot={active?.kind === 'team' ? <KnockingNow /> : null}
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
          <div className="flex h-full min-h-0 w-[360px] flex-shrink-0 flex-col border-r border-border/60 xl:w-[400px]">
            {listPane}
          </div>
          <div className="min-h-0 min-w-0 flex-1">
            {roomPane ?? (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <MessageCircle className="h-7 w-7" />
                </span>
                <p className="text-[17px] font-semibold text-foreground">Pick a chat</p>
                <p className="max-w-xs text-[13px] text-muted-foreground">
                  Choose a room or a person on the left. Start a new one with the button at the top.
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
    return <AppLayout fullHeight>{roomPane}</AppLayout>;
  }

  // The chat home is the list.
  return (
    <AppLayout fullHeight>
      <NewChatSheet open={newOpen} onOpenChange={setNewOpen} onOpenRoom={openDm} />
      {listPane}
      {/* WhatsApp style new chat button, above the phone bar. */}
      <button
        onClick={() => setNewOpen(true)}
        aria-label="Start a new chat"
        className="fixed right-5 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-transform active:scale-95 lg:hidden"
        style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 96px)' }}
      >
        <MessageSquarePlus className="h-6 w-6" />
      </button>
    </AppLayout>
  );
}
