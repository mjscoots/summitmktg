import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { phoneBar } from '@/lib/appNav';
import { phoneTabKey } from '@/lib/navActive';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useUnreadChat } from '@/hooks/useUnreadChat';
import { useComposerKeyboard } from '@/lib/composerKeyboard';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

/**
 * Phone bottom bar: docked to the bottom edge, with its background extending
 * through the iOS safe area. It hides while a chat composer is focused so the
 * input is always tappable. Five identical tabs; one orange tint slides
 * between them to mark the active destination.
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
  const activeIndex = items.findIndex((item) => item.key === activeKey);

  const rowRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  const [popped, setPopped] = useState<number | null>(null);

  // The indicator follows the active tab, and follows it again after a resize.
  useLayoutEffect(() => {
    const measure = () => {
      const row = rowRef.current;
      const tab = tabRefs.current[activeIndex];
      if (!row || !tab) {
        setPill(null);
        return;
      }
      const rowBox = row.getBoundingClientRect();
      const tabBox = tab.getBoundingClientRect();
      setPill({ left: tabBox.left - rowBox.left, width: tabBox.width });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [activeIndex, items.length]);

  useEffect(() => {
    tabRefs.current = tabRefs.current.slice(0, items.length);
  }, [items.length]);

  useEffect(() => {
    const previousBackgroundColor = document.body.style.backgroundColor;
    const previousCanvasColor = document.documentElement.style.backgroundColor;
    const themeColors = Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'));
    const previousThemeColors = themeColors.map((meta) => meta.getAttribute('content'));
    document.documentElement.style.backgroundColor = '#15151e';
    document.body.style.backgroundColor = '#15151e';
    themeColors.forEach((meta) => meta.setAttribute('content', '#15151e'));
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
    <div aria-hidden className="pointer-events-none fixed left-0 right-0 z-[39] lg:hidden" style={{ bottom: -120, height: 'calc(120px + env(safe-area-inset-bottom, 0px))', backgroundColor: '#15151e' }} />
    <nav
      className="fixed left-0 right-0 z-40 bg-card lg:hidden"
      style={{ bottom: 0, paddingBottom: 'env(safe-area-inset-bottom, 0px)', backgroundColor: '#15151e' }}
      aria-label="Primary"
      data-phone-bar
    >
      <div
        ref={rowRef}
        className="relative mx-auto flex w-full max-w-lg items-stretch bg-card p-1.5"
        style={{
          backgroundColor: '#15151e',
        }}
      >
        {pill && (
          <span
            aria-hidden
            className="tab-indicator pointer-events-none absolute rounded bg-manage/[0.14]"
            style={{
              top: 6,
              bottom: 6,
              width: pill.width,
              transform: `translateX(${pill.left}px)`,
            }}
          />
        )}

        {items.map((item, i) => {
          const active = i === activeIndex;
          return (
            <button
              key={item.path}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              onClick={() => {
                setPopped(i);
                window.setTimeout(() => setPopped(null), 280);
                if (item.path === '/app/chat') markRead();
                navigate(item.path);
              }}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'press relative z-[1] flex min-h-[48px] min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-1 rounded px-0 py-1.5 transition-colors',
                active ? 'text-manage' : 'text-muted-foreground'
              )}
            >
              <item.icon className={cn('h-[22px] w-[22px]', popped === i && 'nav-icon-pop')} strokeWidth={active ? 2 : 1.75} />
              <span className="whitespace-nowrap text-[10px] font-medium leading-none tracking-tight">{item.label}</span>

              {item.path === '/app/chat' && unreadCount > 0 && (
                <span className="unread-pulse absolute right-[18%] top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
    </>
  );
}
