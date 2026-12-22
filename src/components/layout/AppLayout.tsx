import { ReactNode, useEffect, useRef, type CSSProperties } from 'react';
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



/** Dec 16: the streak and training percent chips no longer show in the phone header. */
const SHOW_PHONE_STATUS_CHIPS = false;

interface AppLayoutProps {
  children: ReactNode;
  fullHeight?: boolean;
}

function explicitBackRoute(pathname: string): string {
  if (/^\/app\/training\/pitch\/[^/]+/.test(pathname)) return '/app/training/pitch';
  if (pathname === '/app/training/pitch') return '/app/training';
  if (pathname === '/app/training/manager-videos') return '/app/manage';
  if (/^\/app\/training\/videos\/[^/]+/.test(pathname)) return '/app/training/videos';
  if (pathname === '/app/training/videos') return '/app/training';
  if (/^\/app\/training\/manager-manual\/[^/]+/.test(pathname)) return '/app/training/manager-manual';
  if (pathname === '/app/training/manager-manual') return '/app/training';
  if (pathname === '/app/interview-process') return '/app/training';
  if (/^\/app\/interviews\/(legacy\/)?[123]$/.test(pathname)) return '/app/forms';
  if (pathname === '/app/one-on-ones/prep') return '/app/forms?section=weekly-1on1s';
  const lessonMatch = pathname.match(/^\/app\/training\/([^/]+)\/[^/]+/);
  if (lessonMatch) return `/app/training/${lessonMatch[1]}`;
  if (/^\/app\/training\/[^/]+/.test(pathname)) return '/app/training';
  if (pathname === '/app/manage') return '/app';
  if (/^\/app\/person\/[^/]+/.test(pathname)) return '/app/team';
  if (['/app/rep-pipeline', '/app/forms', '/app/leads', '/app/pitch-approvals'].includes(pathname)) return '/app/manage';
  return '/app';
}

export function AppLayout({ children, fullHeight }: AppLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const showBack = location.pathname !== '/app';
  // Back returns to the page the person came from; the parent route is only for a cold open with no in-app history.
  const goBack = () => {
    if (window.history.state && typeof window.history.state.idx === 'number' && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate(explicitBackRoute(location.pathname));
    }
  };
  const { role } = useAuth();
  const isManager = isManagerOrAbove(role);
  useSmartNotifications();
  useAppearanceSync();

  return (
    <AppBackContext.Provider value={true}>
    <ThemeProvider initialRole={isManager ? 'manager' : 'rookie'}>
        <WorkspaceThemeProvider>
        <SidebarProvider defaultOpen={true} style={{ '--sidebar-width': '13rem', '--sidebar-width-icon': '3.5rem' } as CSSProperties}>
          <ImpersonationBanner />
          <ViewAsBanner />
          <div className={cn("min-h-screen flex w-full bg-background", fullHeight && "h-[100dvh] max-h-[100dvh]")}> 
            <AppSidebar />
            <div className="flex-1 flex flex-col min-w-0">
              {/* Desktop top bar */}
              <header className="hidden lg:flex sticky top-0 z-40 h-14 items-center justify-between bg-[#15151e] px-8" style={{ backgroundColor: '#15151e', backgroundImage: 'none', backdropFilter: 'none' }}>
                {/* The sidebar owns the wordmark at this width. */}
                {showBack ? <Button variant="ghost" className="min-h-11 gap-1 px-2" onClick={goBack}><ChevronLeft className="h-4 w-4" />Back</Button> : <div aria-hidden="true" />}
                <div className="flex items-center gap-3">
                  <GlobalSearch />
                  <StatusBar />
                  <NotificationBell />
                </div>
              </header>

              {/* Mobile header - the workspace control replaces the sidebar */}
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

              <WorkspaceScopedMain fullHeight={fullHeight}>{children}</WorkspaceScopedMain>
              <MobileBottomNav />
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
function WorkspaceScopedMain({ children, fullHeight }: { children: ReactNode; fullHeight?: boolean }) {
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
        'app-main-pad app-figures flex-1 overflow-x-hidden [&_h1]:tracking-tight [&_h2]:tracking-tight',
        fullHeight && 'min-h-0 overflow-hidden'
      )}
      data-app-main
    >
      {/* Keyed by path so each route change fades and lifts once. */}
      <div
        key={location.pathname}
        className={cn('page-transition', direction === 'back' ? 'page-transition-back' : 'page-transition-forward', fullHeight && 'h-full min-h-0')}
      >
        <VerticalRouteGuard>{children}</VerticalRouteGuard>
      </div>
    </main>
  );
}
