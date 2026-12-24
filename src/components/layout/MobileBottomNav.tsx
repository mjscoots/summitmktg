import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { phoneBar } from '@/lib/appNav';
import { phoneTabKey } from '@/lib/navActive';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useUnreadChat } from '@/hooks/useUnreadChat';
import { useComposerKeyboard } from '@/lib/composerKeyboard';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

const BAR = '#0B0B0D';

/**
 * Phone bottom bar: a frosted obsidian tab bar docked to the bottom edge, its
 * colour running through the iOS safe area. It hides while a chat composer is
 * focused so the input is always tappable. Five equal tabs; the active one
 * carries a thin orange bar on top and an orange icon and label.
 */
export function MobileBottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { unreadCount, markRead } = useUnreadChat();
  const { focused } = useComposerKeyboard();
  const { activeVertical } = useWorkspace();
  const { role, profile } = useAuth();
  const items = phoneBar(activeVertical, role, profile?.experience);

  // One tab is always lit: a page that is not Home, Learn, Chat or Leaderboard lives under More.
  const activeKey = phoneTabKey(location.pathname, location.search);

  // The page canvas and the browser chrome match the bar, so the home indicator area never shows a seam.
  useEffect(() => {
    const previousBackgroundColor = document.body.style.backgroundColor;
    const previousCanvasColor = document.documentElement.style.backgroundColor;
    const themeColors = Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'));
    const previousThemeColors = themeColors.map((meta) => meta.getAttribute('content'));
    document.documentElement.style.backgroundColor = BAR;
    document.body.style.backgroundColor = BAR;
    themeColors.forEach((meta) => meta.setAttribute('content', BAR));
    return () => {
      document.documentElement.style.backgroundColor = previousCanvasColor;
      document.body.style.backgroundColor = previousBackgroundColor;
      themeColors.forEach((meta, index) => {
        const previous = previousThemeColors[index];
        if (previous === null) meta.removeAttribute('content');
        else meta.setAttribute('content', previous);
      });
    };
  }, []);

  if (focused) return null;

  return (
    <>
      {/* Solid colour under the bar for overscroll and the home indicator area. */}
      <div
        aria-hidden
        className="pointer-events-none fixed left-0 right-0 z-[39] lg:hidden"
        style={{ bottom: -120, height: 'calc(120px + env(safe-area-inset-bottom, 0px))', backgroundColor: BAR }}
      />
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/[0.08] bg-[#0B0B0D]/95 backdrop-blur-xl lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        aria-label="Primary"
        data-phone-bar
      >
        <div className="mx-auto flex w-full max-w-lg items-stretch">
          {items.map((item) => {
            const active = item.key === activeKey;
            const showUnread = item.path === '/app/chat' && unreadCount > 0;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => {
                  if (item.path === '/app/chat') markRead();
                  navigate(item.path);
                }}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-[52px] min-w-0 flex-1 basis-0 touch-manipulation select-none flex-col items-center justify-center gap-1 pb-1.5 pt-2 transition-colors duration-150 [-webkit-tap-highlight-color:transparent]',
                  active ? 'text-[#FF6A00]' : 'text-white/45 active:text-white/70'
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'absolute left-1/2 top-0 h-[2px] w-6 -translate-x-1/2 rounded-full bg-[#FF6A00] transition-opacity duration-150',
                    active ? 'opacity-100' : 'opacity-0'
                  )}
                />
                <span className="relative flex">
                  <item.icon className="h-[20px] w-[20px]" strokeWidth={active ? 2 : 1.5} />
                  {showUnread && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-[#FF6A00] px-1 text-[10px] font-semibold leading-none tabular-nums text-white ring-2 ring-[#0B0B0D]">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </span>
                <span className="whitespace-nowrap text-[10px] font-medium leading-none tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
