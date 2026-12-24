import { ReactNode, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';
import { useAuth } from '@/hooks/useAuth';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { GlobalSearch } from '@/components/search/GlobalSearch';
import { StatusBar } from './StatusBar';
import { ImpersonationBanner } from './ImpersonationBanner';
import { ViewAsBanner } from './ViewAsBanner';
import { useSmartNotifications } from '@/hooks/useSmartNotifications';
import { cn } from '@/lib/utils';
import { isManagerOrAbove } from '@/lib/roles';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { WorkspaceThemeProvider } from '@/components/workspace/WorkspaceThemeProvider';
import { MobileBottomNav } from './MobileBottomNav';
import { LockedInMoment } from '@/components/home/LockedInMoment';
import { WorkspaceSheet } from './WorkspaceSheet';
import { Wordmark } from '@/components/brand/Wordmark';
import { useAppearanceSync } from '@/hooks/useAppearance';
import { VerticalRouteGuard } from '@/components/workspace/VerticalRouteGuard';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppBackContext } from '@/contexts/AppBackContext';
import { InstallAppStep } from '@/components/shared/InstallAppStep';
import { explicitBackRoute } from '@/lib/navActive';
import { canOpenManage } from '@/lib/appNav';
import { useMyTeam } from '@/hooks/useMyTeam';
import { TeamCrestBadge } from '@/components/shared/TeamCrestBadge';
import { ProfilePhotoBanner } from './ProfilePhotoBanner';



/** Dec 16: the streak and training percent chips no longer show in the phone header. */
const SHOW_PHONE_STATUS_CHIPS = false;

interface AppLayoutProps {
  children: ReactNode;
  fullHeight?: boolean;
  hideMobileHeader?: boolean;
  /** A phone screen that owns the bottom edge itself, such as an open chat room. */
  hideMobileBottomNav?: boolean;
}

/**
 * The visible area of a phone screen while the keyboard is up. Used by a full
 * height screen with no bottom bar so its column ends flush above the keyboard.
 * Null on desktop, or when the browser does not report it.
 */
function useKeyboardViewport(active: boolean) {
  const [box, setBox] = useState<{ height: number; top: number } | null>(null);
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!active || !vv) { setBox(null); return; }
    const phone = window.matchMedia ? window.matchMedia('(max-width: 1023px)') : null;
    const sync = () => {
      if (phone && !phone.matches) { setBox(null); return; }
      // The phone root already insets its content by the top safe area.
      const root = document.getElementById('root');
      const inset = root ? parseFloat(getComputedStyle(root).paddingTop) || 0 : 0;
      const height = Math.round(vv.height - inset);
      const top = Math.max(0, Math.round(vv.offsetTop));
      setBox((prev) => (prev && prev.height === height && prev.top === top ? prev : { height, top }));
    };
    sync();
    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);
    phone?.addEventListener?.('change', sync);
    return () => {
      vv.removeEventListener('resize', sync);
      vv.removeEventListener('scroll', sync);
      phone?.removeEventListener?.('change', sync);
    };
  }, [active]);
  return box;
}

export function AppLayout({ children, fullHeight, hideMobileHeader, hideMobileBottomNav }: AppLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const showBack = location.pathname !== '/app';
  const { role, profile } = useAuth();
  // Back is always one screen: the screen the person came from, or on a cold open (a link, a refresh) the page one level up.
  const goBack = () => {
    if (window.history.state && typeof window.history.state.idx === 'number' && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      // The parent takes this screen's place, so the next Back keeps climbing instead of bouncing back down here.
      navigate(explicitBackRoute(location.pathname, location.search, { canManage: canOpenManage(role, profile?.experience) }), { replace: true });
    }
  };
  const isManager = isManagerOrAbove(role);
  // Only people on a team get a crest in the header.
  const { team, theme } = useMyTeam();
  useSmartNotifications();
  useAppearanceSync();
  const flushToKeyboard = !!fullHeight && !!hideMobileBottomNav;
  const keyboardBox = useKeyboardViewport(flushToKeyboard);
  const flushStyle: CSSProperties | undefined = !flushToKeyboard
    ? undefined
    : keyboardBox
      ? {
          height: `${keyboardBox.height}px`,
          maxHeight: `${keyboardBox.height}px`,
          minHeight: 0,
          // iOS slides the page up under the keyboard; follow it so the header stays on screen.
          transform: keyboardBox.top ? `translateY(${keyboardBox.top}px)` : undefined,
        }
      : { height: '100dvh', maxHeight: '100dvh' };

  return (
    <AppBackContext.Provider value={true}>
    <ThemeProvider initialRole={isManager ? 'manager' : 'rookie'}>
        <WorkspaceThemeProvider>
        <SidebarProvider defaultOpen={true} style={{ '--sidebar-width': '13rem', '--sidebar-width-icon': '3.5rem' } as CSSProperties}>
          <ImpersonationBanner />
          <ViewAsBanner />
          <div className={cn("min-h-screen flex w-full max-w-full overflow-x-hidden bg-background", fullHeight && "h-[100dvh] max-h-[100dvh]")} style={flushStyle}>
            <AppSidebar />
            <div className="flex-1 flex flex-col min-w-0 max-w-full overflow-x-hidden">
              {/* Desktop top bar */}
              <header className="hidden lg:flex sticky top-0 z-40 h-14 items-center justify-between bg-[#15151e] px-8" style={{ backgroundColor: '#15151e', backgroundImage: 'none', backdropFilter: 'none' }}>
                {/* The sidebar owns the wordmark at this width. */}
                {showBack ? <Button variant="ghost" className="min-h-11 gap-1 px-2" onClick={goBack}><ChevronLeft className="h-4 w-4" />Back</Button> : <div aria-hidden="true" />}
                <div className="flex items-center gap-3">
                  {team && <TeamCrestBadge theme={theme} logoUrl={team.logo_url} size="xs" />}
                  <GlobalSearch />
                  <StatusBar />
                  <NotificationBell />
                </div>
              </header>

              {/* Mobile header - the workspace control replaces the sidebar */}
              {!hideMobileHeader && <>
              <div aria-hidden className="pointer-events-none fixed left-0 right-0 top-0 z-50 lg:hidden" style={{ height: 'env(safe-area-inset-top, 0px)', backgroundColor: '#15151e' }} />
              <header
                className="lg:hidden sticky top-0 z-50 px-5 py-2 border-b border-white/10"
                style={{ backgroundColor: '#15151e', background: '#15151e', backgroundImage: 'none', backdropFilter: 'none', WebkitBackdropFilter: 'none', opacity: 1, isolation: 'isolate' }}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex min-w-0 items-center gap-2">
                    {showBack ? <Button variant="ghost" className="min-h-11 shrink-0 gap-1 px-1" onClick={goBack}><ChevronLeft className="h-4 w-4" />Back</Button> : <button onClick={() => navigate('/app')} className="flex flex-shrink-0 items-center" aria-label="Trinity home">
                      {/* The compact wordmark is ~173px wide. Below 480px it
                          overlaps the search and menu, so those widths get the mark only. */}
                      <span className="hidden min-[480px]:flex">
                        <Wordmark variant="compact" height={30} />
                      </span>
                      <span className="flex min-[480px]:hidden">
                        <Wordmark variant="mark" height={28} />
                      </span>
                    </button>}



                    <WorkspaceSheet />
                    {/* The crest alone on a phone; the team name joins it once there is room. */}
                    {team && <TeamCrestBadge theme={theme} logoUrl={team.logo_url} size="xs" labelClassName="hidden min-[520px]:inline" />}
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0 overflow-visible">
                    <button
                      onClick={() => navigate('/app/ask')}
                      className="hidden min-[400px]:inline-flex min-h-11 items-center rounded-xl px-2 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Ask
                    </button>

                    <GlobalSearch />
                    {SHOW_PHONE_STATUS_CHIPS && <div className={showBack ? 'hidden min-[480px]:block' : ''}><StatusBar /></div>}
                    <NotificationBell />
                  </div>
                </div>
              </header>
              </>}

              <ProfilePhotoBanner />
              <WorkspaceScopedMain fullHeight={fullHeight} hideMobileBottomNav={hideMobileBottomNav}>{children}</WorkspaceScopedMain>
              {!hideMobileBottomNav && <MobileBottomNav />}
              <LockedInMoment />
              <InstallAppStep />



            </div>
          </div>
        </SidebarProvider>
        </WorkspaceThemeProvider>
    </ThemeProvider>
    </AppBackContext.Provider>
  );
}

/**
 * Remounts the whole screen when the workspace changes so no list, count or
 * query keeps data from the previous workspace.
 */
function WorkspaceScopedMain({ children, fullHeight, hideMobileBottomNav }: { children: ReactNode; fullHeight?: boolean; hideMobileBottomNav?: boolean }) {
  const { activeVertical, epoch } = useWorkspace();
  const location = useLocation();
  const lastIndex = useRef<number>(window.history.state?.idx ?? 0);
  const nextIndex = window.history.state?.idx ?? lastIndex.current;
  const direction = nextIndex < lastIndex.current ? 'back' : 'forward';

  useEffect(() => {
    lastIndex.current = nextIndex;
  }, [location.key, nextIndex]);
  return (
    <main
      key={`${activeVertical}:${epoch}`}
      className={cn(
        hideMobileBottomNav ? 'pb-0' : 'app-main-pad',
        'app-figures flex-1 overflow-x-hidden [&_h1]:tracking-tight [&_h2]:tracking-tight',
        fullHeight && 'min-h-0 overflow-hidden'
      )}
      data-app-main
    >
      {/* Keyed by path so each route change fades and lifts once. */}
      <div
        key={location.pathname}
        className={cn('page-transition min-w-0 max-w-full', direction === 'back' ? 'page-transition-back' : 'page-transition-forward', fullHeight && 'h-full min-h-0')}
      >
        <VerticalRouteGuard>{children}</VerticalRouteGuard>
      </div>
    </main>
  );
}
