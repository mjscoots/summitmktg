import { useState } from 'react';
import { Bell } from 'lucide-react';
import { useNotifications } from '@/hooks/useNotifications';
import { formatDistanceToNowStrict } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import {
  Popover, PopoverContent, PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

function notificationDestination(link: string) {
  if (link.startsWith('/app/admin-team')) return `/admin/requests${link.slice('/app/admin-team'.length)}`;
  if (link.startsWith('/app/admin?')) return `/admin/requests${link.slice('/app/admin'.length)}`;
  return link;
}

/** "3m", "2h", "5d": a short stamp that fits on the title line. */
function shortAgo(at: string) {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return '';
  if (Date.now() - date.getTime() < 60_000) return 'now';
  return formatDistanceToNowStrict(date)
    .replace(/ seconds?/, 's')
    .replace(/ minutes?/, 'm')
    .replace(/ hours?/, 'h')
    .replace(/ days?/, 'd')
    .replace(/ months?/, 'mo')
    .replace(/ years?/, 'y');
}

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();

  const handleNotificationClick = async (notification: typeof notifications[0]) => {
    if (!notification.is_read) await markAsRead(notification.id);
    if (notification.link) { navigate(notificationDestination(notification.link)); setIsOpen(false); }
  };

  // Opening the bell marks nothing read. A row is read when tapped,
  // or through the explicit Mark all read button.
  const pushOff = typeof Notification !== 'undefined' && Notification.permission !== 'granted';
  const hasUnread = unreadCount > 0;

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          className="relative flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground data-[state=open]:text-foreground"
          aria-label={hasUnread ? `${unreadCount} unread notifications` : 'Notifications'}
        >
          <Bell className={cn('h-5 w-5', hasUnread && 'text-foreground')} strokeWidth={1.75} />
          {hasUnread && (
            <span aria-hidden className="absolute right-[11px] top-[11px] h-2 w-2 rounded-full bg-[#FF6A00] ring-2 ring-[#15151e] [.light_&]:ring-background" />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[min(22.5rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111113] p-0 text-white shadow-2xl"
      >
        <div className="flex h-12 items-center justify-between border-b border-white/[0.08] pl-4 pr-2">
          <h3 className="text-[15px] font-semibold tracking-tight text-white">Notifications</h3>
          {hasUnread && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="flex h-8 items-center rounded-lg px-2 text-[12px] font-medium text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              Mark all read
            </button>
          )}
        </div>

        <div className="max-h-[min(26rem,60vh)] overflow-y-auto overscroll-contain">
          {notifications.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-[14px] font-semibold text-white/85">All caught up</p>
              <p className="mt-1 text-[13px] text-white/45">No notifications right now.</p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    onClick={() => handleNotificationClick(notification)}
                    className="flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-white/[0.04]"
                  >
                    <span
                      aria-hidden
                      data-unread-dot
                      className={cn(
                        'mt-[7px] h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#FF6A00]',
                        notification.is_read && 'invisible'
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-3">
                        <span
                          className={cn(
                            'min-w-0 flex-1 truncate text-[14px] font-semibold leading-5',
                            notification.is_read ? 'text-white/70' : 'text-white'
                          )}
                        >
                          {notification.title}
                        </span>
                        <span className="flex-shrink-0 text-[11px] tabular-nums text-white/40">
                          {shortAgo(notification.created_at)}
                        </span>
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-[13px] leading-[18px] text-white/50">
                        {notification.message}
                      </span>
                    </span>
                    {!notification.is_read && <span className="sr-only">Unread</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {pushOff && (
          <button
            onClick={() => { setIsOpen(false); navigate('/app/profile'); }}
            className="flex min-h-[44px] w-full items-center border-t border-white/[0.08] px-4 text-left text-[12px] text-white/50 transition-colors hover:bg-white/[0.04] hover:text-white"
          >
            Turn on push in Settings
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
