import { useEffect, useState, lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate, useParams, useSearchParams, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { sectionForTab } from "@/lib/adminSections";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { MANAGER_TRAINING_COURSES } from '@/lib/trainingAccess';
import { LoadingScreen } from "@/components/brand/LoadingScreen";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RookieViewProvider } from "@/contexts/RookieViewContext";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";
import { VerticalRouteGuard } from '@/components/workspace/VerticalRouteGuard';
import { WorkspaceThemeProvider } from "@/components/workspace/WorkspaceThemeProvider";
import { useActivityTracking } from "@/hooks/useActivityTracking";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ScrollToTop } from "@/components/ScrollToTop";
import { RouteTitle } from "@/components/RouteTitle";
import { lazyRoute, isChunkLoadError, recoverFromStaleBuild, clearChunkRetryLatch } from "@/lib/lazyRoute";
import RootOverlays from "@/components/layout/RootOverlays";
import { PublicHeader } from "@/components/recruiting/PublicHeader";
import RootRoute from "@/components/RootRoute";
import { InstallAppStep } from '@/components/shared/InstallAppStep';
import { applicationReferralPath } from '@/lib/applicationHandoff';

/** Adds the orange accent on every path except the cover ("/"). */
function ThemeOrangeScope() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.body.classList.toggle("theme-orange", pathname !== "/");
    // Dec 30 2026: darker orange accent inside the signed-in app only.
    const inApp = pathname.startsWith("/app") || pathname.startsWith("/admin") || pathname.startsWith("/command") || pathname.startsWith("/bootcamp") || pathname.startsWith("/recruit-course") || pathname.startsWith("/summer-checklist");
    document.body.classList.toggle("app-dark-orange", inApp);
  }, [pathname]);
  return null;
}

// Every route-level page is loaded on demand so the first paint ships only the
// shell. Pass 159: the login page and the not found page load on demand too, so
// the cover never pays for the overlay libraries they pull in.
const AuthPage = lazyRoute(() => import("./pages/app/AuthPage"));
const NotFound = lazyRoute(() => import("./pages/NotFound"));

// Pass 222 - the front door is the one route every visitor hits, so it travels
// in the initial bundle instead of behind a second round trip. Every other
// route stays split.

const IndustryPage = lazyRoute(() => import("./pages/IndustryPage"));
const InvitePage = lazyRoute(() => import("./pages/InvitePage"));
const JoinRedirect = lazyRoute(() => import("./pages/JoinRedirect"));
const Recruiting = lazyRoute(() => import("./pages/Recruiting"));
const Parents = lazyRoute(() => import("./pages/Parents"));
const StartLanding = lazyRoute(() => import("./pages/StartLanding"));
const Privacy = lazyRoute(() => import("./pages/Privacy"));
const Terms = lazyRoute(() => import("./pages/Terms"));
const RookieApplication = lazyRoute(() => import("./pages/RookieApplication"));
const VetApplication = lazyRoute(() => import("./pages/VetApplication"));
const ApplyChooser = lazyRoute(() => import("./pages/ApplyChooser"));
const ApplySuccess = lazyRoute(() => import("./pages/ApplySuccess"));
const PendingApproval = lazyRoute(() => import("./pages/app/PendingApproval"));
const ResetPasswordPage = lazyRoute(() => import("./pages/app/ResetPasswordPage"));
const AgreementPage = lazyRoute(() => import("./pages/app/AgreementPage"));

const PortalLayout = lazyRoute(() => import("./components/portal/PortalLayout"));
const PortalHome = lazyRoute(() => import("./pages/portal/PortalHome"));
const PortalTraining = lazyRoute(() => import("./pages/portal/PortalTraining"));
const PortalDoc = lazyRoute(() => import("./pages/portal/PortalDoc"));
const PortalOneOnOnes = lazyRoute(() => import("./pages/portal/PortalOneOnOnes"));
const PortalOneOnOne = lazyRoute(() => import("./pages/portal/PortalOneOnOne"));
const PortalForms = lazyRoute(() => import("./pages/portal/PortalForms"));
const PortalResources = lazyRoute(() => import("./pages/portal/PortalResources"));
const PortalCalendar = lazyRoute(() => import("./pages/portal/PortalCalendar"));
const PortalClaimLeads = lazyRoute(() => import("./pages/portal/PortalClaimLeads"));
const PortalLibrary = lazyRoute(() => import("./pages/portal/PortalLibrary"));
const DashboardPage = lazyRoute(() => import("./pages/app/DashboardPage"));
const TrainingPage = lazyRoute(() => import("./pages/app/TrainingPage"));
const PitchTrackPage = lazyRoute(() => import("./pages/app/PitchTrackPage"));
const PitchStepPage = lazyRoute(() => import("./pages/app/PitchStepPage"));
const ManagePage = lazyRoute(() => import("./pages/app/ManagePage"));
const PitchVideoLibraryGate = lazyRoute(() => import("./components/training/TrainingGates").then((module) => ({ default: module.PitchVideoLibraryGate })));
const PitchVideoPlayerGate = lazyRoute(() => import("./components/training/TrainingGates").then((module) => ({ default: module.PitchVideoPlayerGate })));
const ManageAccessGate = lazyRoute(() => import("./components/training/TrainingGates").then((module) => ({ default: module.ManageAccessGate })));
const ProgressPage = lazyRoute(() => import("./pages/app/ProgressPage"));
const RewardsPage = lazyRoute(() => import("./pages/app/RewardsPage"));


// Lazy-loaded pages (loaded on demand to reduce initial bundle)
const BootcampLock = lazyRoute(() => import("./pages/app/BootcampLock"));
const BootcampPhase1 = lazyRoute(() => import("./pages/app/BootcampPhase1"));
const BootcampPhase2 = lazyRoute(() => import("./pages/app/BootcampPhase2"));
const BootcampMomentum = lazyRoute(() => import("./pages/app/BootcampMomentum"));
const BootcampPhase3 = lazyRoute(() => import("./pages/app/BootcampPhase3"));
const TrainingCoursePage = lazyRoute(() => import("./pages/app/TrainingCoursePage"));
const ManagerTrainingPage = lazyRoute(() => import("./pages/app/ManagerTrainingPage"));
const ManagerTrainingGate = lazyRoute(() => import("./components/training/TrainingGates").then((module) => ({ default: module.ManagerTrainingGate })));
const LessonPage = lazyRoute(() => import("./pages/app/LessonPage"));
const LeaderboardPage = lazyRoute(() => import("./pages/app/LeaderboardPage"));
const EventsPage = lazyRoute(() => import("./pages/app/EventsPage"));
const MyTeamPage = lazyRoute(() => import("./pages/app/MyTeamPage"));
const MyTreePage = lazyRoute(() => import('./pages/app/MyTreePage'));
const HiringPage = lazyRoute(() => import('./pages/app/HiringPage'));
const OwnerAccessPage = lazyRoute(() => import('./pages/app/OwnerAccessPage'));
const OwnerHubPage = lazyRoute(() => import('./pages/app/OwnerHubPage'));
const PersonAppLayout = lazyRoute(() => import('./components/layout/AppLayout').then((module) => ({ default: module.AppLayout })));

const ProfilePage = lazyRoute(() => import("./pages/app/ProfilePage"));
const ChatLookPage = lazyRoute(() => import("./pages/app/ChatLookPage"));
const SettingsPage = lazyRoute(() => import("./pages/app/SettingsPage"));
const AppearancePage = lazyRoute(() => import("./pages/app/AppearancePage"));
const NotificationsPage = lazyRoute(() => import("./pages/app/NotificationsPage"));
const AccountPage = lazyRoute(() => import("./pages/app/AccountPage"));
const InterviewsPage = lazyRoute(() => import("./pages/app/InterviewsPage"));
const Interview1Page = lazyRoute(() => import("./pages/app/Interview1Page"));
const Interview2Page = lazyRoute(() => import("./pages/app/Interview2Page"));
const Interview3Page = lazyRoute(() => import("./pages/app/Interview3Page"));
const Interview1PageLegacy = lazyRoute(() => import("./pages/app/legacy/Interview1PageLegacy"));
const Interview2PageLegacy = lazyRoute(() => import("./pages/app/legacy/Interview2PageLegacy"));
const Interview3PageLegacy = lazyRoute(() => import("./pages/app/legacy/Interview3PageLegacy"));

const InterviewProcessPage = lazyRoute(() => import("./pages/app/InterviewProcessPage"));
const RecruitCoursePage = lazyRoute(() => import("./pages/app/RecruitCoursePage"));
const TrainingVideosPage = lazyRoute(() => import("./pages/app/TrainingVideosPage"));
const ManagerTrainingVideosPage = lazyRoute(() => import("./pages/app/ManagerTrainingVideosPage"));
const AdminTeamPage = lazyRoute(() => import("./pages/app/AdminTeamPage"));
const VideoPlayerPage = lazyRoute(() => import("./pages/app/VideoPlayerPage"));
const ChatPage = lazyRoute(() => import("./pages/app/ChatPage"));
const LinksPage = lazyRoute(() => import("./pages/app/LinksPage"));
const OneOnOnePrepPage = lazyRoute(() => import("./pages/app/OneOnOnePrepPage"));
const ManagerDayPage = lazyRoute(() => import("./pages/app/ManagerDayPage"));
const PitchApprovalsPage = lazyRoute(() => import("./pages/app/PitchApprovalsPage"));
const WarRoomPage = lazyRoute(() => import("./pages/app/WarRoomPage"));
const EstimateEarningsPage = lazyRoute(() => import("./pages/app/EstimateEarningsPage"));
const RepLogisticsPage = lazyRoute(() => import("./pages/app/RepLogisticsPage"));
const RepPipelinePage = lazyRoute(() => import("./pages/app/RepPipelinePage"));
const CommandCenterPage = lazyRoute(() => import("./pages/app/CommandCenterPage"));
const ManagerMeetingPage = lazyRoute(() => import("./pages/app/ManagerMeetingPage"));
const RosterSweepPage = lazyRoute(() => import("./pages/app/RosterSweepPage"));
const TicketPage = lazyRoute(() => import("./pages/TicketPage"));
const RecruitsPage = lazyRoute(() => import("./pages/app/RecruitsPage"));
const LeadsPage = lazyRoute(() => import("./pages/app/LeadsPage"));
// Hidden for now (Dec 4 2026); kept for when /app/money comes back.
// const MyMoneyPage = lazyRoute(() => import("./pages/app/MyMoneyPage"));
const StacksPage = lazyRoute(() => import("./pages/app/StacksPage"));
const FiberLadderPage = lazyRoute(() => import("./pages/app/FiberLadderPage"));

const InstallsPage = lazyRoute(() => import('@/pages/app/InstallsPage'));
const MissionsPage = lazyRoute(() => import('@/pages/app/MissionsPage'));
const PipelinePage = lazyRoute(() => import('@/pages/app/PipelinePage'));

const AskSummitPage = lazyRoute(() => import("./pages/app/AskSummitPage"));
const ScriptsPage = lazyRoute(() => import("./pages/app/ScriptsPage"));
// Dec 24: Doors mode is archived for the off-season (page file kept).
// const DoorsPage = lazyRoute(() => import("./pages/app/DoorsPage"));
const AlumniPage = lazyRoute(() => import("./pages/app/AlumniPage"));
const PersonProfilePage = lazyRoute(() => import("./pages/app/PersonProfilePage"));
const SeasonPage = lazyRoute(() => import("./pages/app/SeasonPage"));
const IndustriesPage = lazyRoute(() => import("./pages/app/IndustriesPage"));
const MorePage = lazyRoute(() => import("./pages/app/MorePage"));


/** The one query cache: data stays fresh for two minutes and is kept for fifteen. */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      gcTime: 1000 * 60 * 15,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

/** The screens behind the phone tabs, fetched ahead so a tab never opens on a blank wait. */
const TAB_CHUNKS: Array<() => Promise<unknown>> = [
  () => import("./pages/app/DashboardPage"),
  () => import("./pages/app/TrainingPage"),
  () => import("./pages/app/ChatPage"),
  () => import("./pages/app/LeaderboardPage"),
  () => import("./pages/app/MorePage"),
  () => import("./pages/app/MyTeamPage"),
  () => import("./pages/app/RewardsPage"),
];

/** Once someone is signed in and the browser is idle, load the tab screens in the background. */
function useIdleTabPrefetch(signedIn: boolean) {
  useEffect(() => {
    if (!signedIn) return;
    const run = () => {
      // A failed background fetch is harmless: the tab loads the normal way when opened.
      TAB_CHUNKS.forEach((load) => { void load().catch(() => undefined); });
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(run, { timeout: 2500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(run, 1200);
    return () => window.clearTimeout(timer);
  }, [signedIn]);
}

/** Old /admin/team?tab=... links land in the section that now owns that tab. */
function AdminTabRedirect() {
  const [params] = useSearchParams();
  const tab = params.get('tab');
  const section = sectionForTab(tab);
  return <Navigate to={`/admin/${section}${tab ? `?tab=${tab}` : ''}`} replace />;
}

/** Old /app/videos/:id deep links land on the same video in the training library. */
// #1240: only the Pest industry page is public. /industries/fiber and
// /industries/life go to the Pest page; IndustryPage keeps its code.
function PestOnlyIndustryRoute() {
  const { slug } = useParams();
  if ((slug || '').toLowerCase() !== 'pest') return <Navigate to="/industries/pest" replace />;
  return <IndustryPage />;
}

/** #1240 one door: /apply goes straight to the rookie request form, keeping ?query (ref, vertical). ApplyChooser is kept, hidden. */
function ApplyDoorRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/apply/rookie${search}`} replace />;
}

/** Personal and pillar links keep their options and carry the referring rep into the application. */
function RefLinkRedirect() {
  const { code } = useParams();
  const { search } = useLocation();
  return <Navigate to={applicationReferralPath(search, { code })} replace />;
}

function PillarLinkRedirect() {
  const { token } = useParams();
  const { search } = useLocation();
  return <Navigate to={applicationReferralPath(search, { pillarToken: token })} replace />;
}

/** Where the home screen icon opens: the app when signed in, sign-in when not. */
function HomeScreenStart() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) {
    return <LoadingScreen />;
  }
  return <Navigate to={isAuthenticated ? '/app' : '/login'} replace />;
}

/** Old open sign-up links: accounts are invite-only, so these show sign-in with a notice. */
/** Old Forms, Interviews and Weekly 1-on-1 addresses open Manage and keep the toggle named in the address. */
function ManageRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: '/app/manage', search }} replace />;
}

function SignupRedirect() {
  return <Navigate to="/login?mode=signup" replace />;
}

function VideoDeepLinkRedirect() {
  const { videoId } = useParams<{ videoId: string }>();
  return <Navigate to={`/app/training/videos/${videoId ?? ''}`} replace />;
}

function TrainingCourseAccess({ children }: { children: ReactNode }) {
  const { courseSlug } = useParams();
  // Manager Manual and Recruiting Resources belong to the manager part of Learn.
  return MANAGER_TRAINING_COURSES.includes(courseSlug ?? '') ? <ManagerTrainingGate>{children}</ManagerTrainingGate> : <>{children}</>;
}

function LazyFallback() {
  return <LoadingScreen />;
}


 // Inner app component to use hooks
 function AppContent() {
   // Initialize activity tracking
   useActivityTracking();
   const { user } = useAuth();
   useIdleTabPrefetch(Boolean(user));

   // A render on this build means the chunks are healthy again.
   useEffect(() => { clearChunkRetryLatch(); }, []);

   // Global unhandled rejection handler - prevents silent black screens on mobile
   useEffect(() => {
     const handleRejection = (event: PromiseRejectionEvent) => {
       console.error("Unhandled promise rejection:", event.reason);
       // A dead chunk hash is recovered silently: caches go, the page reloads once.
       if (isChunkLoadError(event.reason)) {
         event.preventDefault();
         void recoverFromStaleBuild();
         return;
       }
       // Don't show toast for auth refresh errors (expected on stale sessions)
       const msg = String(event.reason?.message || event.reason || "");
       if (!msg.includes("Refresh Token") && !msg.includes("JWT")) {
         // Pass 157 - sonner loads with the toast, not with the shell.
         void import("sonner").then(({ toast }) =>
           toast.error("That screen failed to load. Refresh the page to try again.")
         );
       }
       event.preventDefault();
     };

     const handleError = (event: ErrorEvent) => {
       console.error("Unhandled error:", event.error);
       event.preventDefault();
     };

     window.addEventListener("unhandledrejection", handleRejection);
     window.addEventListener("error", handleError);
     return () => {
       window.removeEventListener("unhandledrejection", handleRejection);
       window.removeEventListener("error", handleError);
     };
   }, []);

   return (
     <>
       <RootOverlays />

        <BrowserRouter>
          <ScrollToTop />
          <RouteTitle />
          <ThemeOrangeScope />
           <PublicHeader />
          <Suspense fallback={<LazyFallback />}>
           <WorkspaceProvider>
           <Routes>
             {/* ========== PUBLIC ROUTES ========== */}
             <Route path="/" element={<RootRoute />} />
             <Route path="/recruiting" element={<Recruiting />} />
             {/* Public Golden Ticket lead capture (QR / no login) */}
             <Route path="/ticket" element={<TicketPage />} />
             <Route path="/parents" element={<Parents />} />
             <Route path="/start" element={<StartLanding />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
             {/* #1240: the site is Pest only (Mathew, Dec 1). Fiber and Life pages are hidden, not deleted. */}
             <Route path="/industries/:slug" element={<PestOnlyIndustryRoute />} />
             <Route path="/join" element={<JoinRedirect />} />
             <Route path="/invite" element={<Navigate to="/login" replace />} />
             <Route path="/invite/:token" element={<InvitePage />} />
             {/* Pillar recruit links open the application with their leader attribution intact. */}
             <Route path="/p/:token" element={<PillarLinkRedirect />} />
             <Route path="/apply" element={<ApplyDoorRedirect />} />

             <Route path="/apply/rookie" element={<RookieApplication />} />
             <Route path="/apply/veteran" element={<VetApplication />} />
             <Route path="/apply/success" element={<ApplySuccess />} />
             <Route path="/r/:code" element={<RefLinkRedirect />} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/auth" element={<Navigate to="/login" replace />} />
              <Route path="/start-app" element={<HomeScreenStart />} />
              {/* #1240: the Nov 2026 portal is hidden (files kept). Its links open the full app. */}
              <Route path="/portal" element={<Navigate to="/app" replace />} />
              <Route path="/portal/training/*" element={<Navigate to="/app/training" replace />} />
              <Route path="/portal/training" element={<Navigate to="/app/training" replace />} />
              <Route path="/portal/one-on-ones/*" element={<Navigate to="/app/weekly-one-on-ones" replace />} />
              <Route path="/portal/forms" element={<Navigate to="/app/manage" replace />} />
              <Route path="/portal/claim-leads" element={<Navigate to="/app/recruits" replace />} />
              <Route path="/portal/resources" element={<Navigate to="/app/links" replace />} />
              <Route path="/portal/calendar" element={<Navigate to="/app/calendar" replace />} />
              <Route path="/portal/*" element={<Navigate to="/app" replace />} />
              <Route path="/pending-approval" element={<><PendingApproval /><InstallAppStep /></>} />
              {/* Easy sign-up links open the sign-up form on /login */}
              <Route path="/signup" element={<SignupRedirect />} />
              <Route path="/pillars" element={<Navigate to="/recruiting#apply" replace />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              {/* ========== DAY ONE WATCH COURSE ========== */}
              <Route path="/recruit-course" element={
                <ProtectedRoute>
                  <><RecruitCoursePage /><InstallAppStep /></>
                </ProtectedRoute>
              } />

               {/* ========== SUMMER CHECKLIST ROUTES ========== */}
              <Route path="/summer-checklist" element={
                <ProtectedRoute skipAppGates>
                  <BootcampLock />
                </ProtectedRoute>
              } />
              <Route path="/summer-checklist/momentum" element={
                <ProtectedRoute skipAppGates>
                  <BootcampMomentum />
                </ProtectedRoute>
              } />
              <Route path="/summer-checklist/phase-1" element={
                <ProtectedRoute skipAppGates>
                  <BootcampPhase1 />
                </ProtectedRoute>
              } />
              <Route path="/summer-checklist/phase-2" element={
                <ProtectedRoute skipAppGates>
                  <BootcampPhase2 />
                </ProtectedRoute>
              } />
              <Route path="/summer-checklist/phase-3" element={
                <ProtectedRoute skipAppGates>
                  <BootcampPhase3 />
                </ProtectedRoute>
              } />

              {/* Legacy bootcamp URLs */}
              <Route path="/bootcamp" element={<Navigate to="/summer-checklist" replace />} />
              <Route path="/bootcamp-lock" element={<Navigate to="/summer-checklist" replace />} />
              <Route path="/bootcamp/momentum" element={<Navigate to="/summer-checklist/momentum" replace />} />
              <Route path="/bootcamp/phase-1" element={<Navigate to="/summer-checklist/phase-1" replace />} />
              <Route path="/bootcamp/phase-2" element={<Navigate to="/summer-checklist/phase-2" replace />} />
              <Route path="/bootcamp/phase-3" element={<Navigate to="/summer-checklist/phase-3" replace />} />

              {/* ========== APP - PROTECTED ROUTES ========== */}

              {/* Main Dashboard */}
              <Route path="/app/agreement" element={
                <ProtectedRoute skipAppGates>
                  <AgreementPage />
                </ProtectedRoute>
              } />
              <Route path="/app" element={
                <ProtectedRoute>
                    <DashboardPage />
                </ProtectedRoute>
              } />

              {/* Legacy routes - redirect to unified /app */}
              <Route path="/app/rookie" element={<Navigate to="/app" replace />} />
              <Route path="/app/manager" element={<Navigate to="/app" replace />} />
             <Route path="/rookie" element={<Navigate to="/app" replace />} />
             <Route path="/manager" element={<Navigate to="/app" replace />} />
             <Route path="/app-redirect" element={<Navigate to="/app" replace />} />
             <Route path="/app/progress" element={
               <ProtectedRoute>
                 <ProgressPage />
               </ProtectedRoute>
             } />
             {/* Dec 30 2026: Rewards merged into Leaderboard. */}
             <Route path="/app/rewards" element={<Navigate to="/app/leaderboard#rewards" replace />} />

              {/* More - every destination the phone bar does not carry */}
              <Route path="/app/more" element={
                <ProtectedRoute>
                    <MorePage />
                </ProtectedRoute>
              } />
              <Route path="/app/menu" element={<Navigate to="/app/more" replace />} />

              {/* Chat */}
              <Route path="/app/chat" element={
                <ProtectedRoute>
                    <ChatPage />
                </ProtectedRoute>
              } />
              <Route path="/app/chat-look" element={
                <ProtectedRoute>
                    <ChatLookPage />
                </ProtectedRoute>
              } />

              {/* Settings */}
              <Route path="/app/settings" element={
                <ProtectedRoute>
                    <SettingsPage />
                </ProtectedRoute>
              } />
              <Route path="/app/appearance" element={
                <ProtectedRoute>
                    <AppearancePage />
                </ProtectedRoute>
              } />
              <Route path="/app/notifications" element={
                <ProtectedRoute>
                    <NotificationsPage />
                </ProtectedRoute>
              } />
              <Route path="/app/account" element={
                <ProtectedRoute>
                    <AccountPage />
                </ProtectedRoute>
              } />

              {/* Training */}
               <Route path="/app/training" element={
                 <ProtectedRoute skipAppGates>
                     <TrainingPage />
                 </ProtectedRoute>
               } />
               <Route path="/app/training/pitch" element={
                 <ProtectedRoute skipAppGates><PitchTrackPage /></ProtectedRoute>
               } />
               <Route path="/app/training/pitch/:stepKey" element={
                 <ProtectedRoute skipAppGates><PitchStepPage /></ProtectedRoute>
               } />
               <Route path="/app/training/videos" element={
                 <ProtectedRoute skipAppGates>
                    <PitchVideoLibraryGate><TrainingVideosPage /></PitchVideoLibraryGate>
                 </ProtectedRoute>
               } />
               <Route path="/app/training/manager-videos" element={
                 /* Dec 16: one video library. ManagerTrainingVideosPage is kept but no longer routed. */
                 <ProtectedRoute skipAppGates><Navigate to="/app/training/videos" replace /></ProtectedRoute>
               } />
               <Route path="/app/training/videos/:videoId" element={
                 <ProtectedRoute skipAppGates>
                    <PitchVideoPlayerGate><VideoPlayerPage /></PitchVideoPlayerGate>
                 </ProtectedRoute>
               } />
               {/* One video library: /app/training/videos */}
               <Route path="/app/videos" element={<ProtectedRoute skipAppGates><Navigate to="/app/training/videos" replace /></ProtectedRoute>} />
               <Route path="/app/videos/:videoId" element={<ProtectedRoute skipAppGates><VideoDeepLinkRedirect /></ProtectedRoute>} />
               {/* The manager part of Learn: everyone but first-year reps (MANAGER_TRAINING_AUDIENCE). */}
               <Route path="/app/training/manager" element={
                 <ProtectedRoute skipAppGates>
                    <ManagerTrainingGate><ManagerTrainingPage /></ManagerTrainingGate>
                 </ProtectedRoute>
               } />
               <Route path="/app/training/:courseSlug" element={
                 <ProtectedRoute skipAppGates>
                    <TrainingCourseAccess><TrainingCoursePage /></TrainingCourseAccess>
                 </ProtectedRoute>
               } />
               <Route path="/app/training/:courseSlug/:lessonId" element={
                 <ProtectedRoute skipAppGates>
                    <TrainingCourseAccess><LessonPage /></TrainingCourseAccess>
                 </ProtectedRoute>
               } />

              {/* My tree is managers only; the Team list is open to every signed-in member */}
              <Route path="/app/tree" element={<ProtectedRoute requiredRole="manager"><MyTreePage /></ProtectedRoute>} />
              {/* Owner Access: every signed contract and who has not signed; the owner only */}
              <Route path="/app/owner-access" element={<ProtectedRoute requiredRole="owner"><OwnerAccessPage /></ProtectedRoute>} />
              {/* OWNER hub: every owner view and tool; the owner only */}
              <Route path="/app/owner" element={<ProtectedRoute requiredRole="owner"><OwnerHubPage /></ProtectedRoute>} />
              <Route path="/app/team" element={
                <ProtectedRoute>
                  <MyTeamPage />
                </ProtectedRoute>
              } />

              {/* New Rep Pipeline (Manager only) */}
              <Route path="/app/rep-pipeline" element={
                <ProtectedRoute requiredRole="manager">
                  <RepPipelinePage />
                </ProtectedRoute>
              } />

              {/* My week folded into Team */}
              <Route path="/app/week" element={<Navigate to="/app/team" replace />} />


              {/* Members directory now lives as a tab inside Team */}
              <Route path="/app/members" element={<Navigate to="/app/team?tab=members" replace />} />

             {/* Profile */}
              <Route path="/app/profile" element={
                <ProtectedRoute>
                    <ProfilePage />
                </ProtectedRoute>
              } />

              {/* Alumni - read-only view for alumni-status accounts */}
              <Route path="/app/alumni" element={
                <ProtectedRoute>
                  <AlumniPage />
                </ProtectedRoute>
              } />

              {/* Person profile - everything the app knows about one person */}
              <Route path="/app/person/:userId" element={
                <ProtectedRoute>
                  <PersonAppLayout><PersonProfilePage /></PersonAppLayout>
                </ProtectedRoute>
              } />

              {/* Leads - every person who has been part of Trinity (manager and above) */}
              <Route path="/app/leads" element={
                <ProtectedRoute requiredRole="manager">
                  <LeadsPage />
                </ProtectedRoute>
              } />

              {/* Recruits - lead funnel (all reps) */}
              <Route path="/app/recruits" element={
                <ProtectedRoute>
                    <RecruitsPage />
                </ProtectedRoute>
              } />

              {/* Fiber installs */}
              <Route path="/app/installs" element={
                <ProtectedRoute>
                    <VerticalRouteGuard><InstallsPage /></VerticalRouteGuard>
                </ProtectedRoute>
              } />

              {/* Full to do list */}
              <Route path="/app/missions" element={
                <ProtectedRoute>
                    <MissionsPage />
                </ProtectedRoute>
              } />


              {/* Life pipeline */}
              <Route path="/app/pipeline" element={
                <ProtectedRoute>
                    <VerticalRouteGuard><PipelinePage /></VerticalRouteGuard>
                </ProtectedRoute>
              } />


              {/* My Money - hidden for now (Dec 4 2026). The page stays in the code
                  (MyMoneyPage) and comes back later for projections; restore the
                  element below to bring it back. */}
              <Route path="/app/money" element={<Navigate to="/app" replace />} />

              {/* Stacks - a manager sets the stack per rep per carrier */}
              <Route path="/app/stacks" element={
                <ProtectedRoute requiredRole="manager">
                    <VerticalRouteGuard><StacksPage /></VerticalRouteGuard>
                </ProtectedRoute>
              } />

              {/* Fiber pay ladder - Fiber workspace only */}
              <Route path="/app/fiber/ladder" element={
                <ProtectedRoute>
                    <VerticalRouteGuard><FiberLadderPage /></VerticalRouteGuard>
                </ProtectedRoute>
              } />



              {/* Scripts library - openers, objections, closes */}
              <Route path="/app/scripts" element={
                <ProtectedRoute>
                    <ScriptsPage />
                </ProtectedRoute>
              } />

              {/* Season Countdown Hub */}
              <Route path="/app/season" element={
                <ProtectedRoute>
                    <VerticalRouteGuard><SeasonPage /></VerticalRouteGuard>
                </ProtectedRoute>
              } />

              {/* Industry hub + onboarding paths */}
              {/* #1240: Pest only. The industries hub (Fiber, Life) is hidden, not deleted. */}
              <Route path="/app/industries" element={<Navigate to="/app" replace />} />



              {/* The field pack now lives inside Learn */}
              <Route path="/app/playbook" element={<Navigate to="/app/training#field-pack" replace />} />


              {/* Dec 24: Doors mode is archived for the off-season; old links open Home. */}
              <Route path="/app/doors" element={<Navigate to="/app" replace />} />


              {/* Ask Trinity - grounded AI assistant */}
              <Route path="/app/ask" element={
                <ProtectedRoute>
                    <AskSummitPage />
                </ProtectedRoute>
              } />



              {/* Leaderboard */}
              <Route path="/app/leaderboard" element={
                <ProtectedRoute>
                    <LeaderboardPage />
                </ProtectedRoute>
              } />

               {/* Links */}
               <Route path="/app/links" element={
                 <ProtectedRoute>
                     <LinksPage />
                 </ProtectedRoute>
               } />

               {/* Calculators - redirect to Resources */}
               <Route path="/app/calculators" element={<Navigate to="/app/links" replace />} />

               {/* Events */}
               <Route path="/app/events" element={
                <ProtectedRoute>
                    <EventsPage />
                </ProtectedRoute>
              } />

               {/* Calendar folded into Events */}
               <Route path="/app/calendar" element={<Navigate to="/app/events" replace />} />


             {/* Forms now live on the Manage page */}
             <Route path="/app/forms" element={<ManageRedirect />} />

             <Route path="/app/interview-process" element={
               <ProtectedRoute>
                 <InterviewProcessPage />
               </ProtectedRoute>
             } />

             {/* Interview sub-routes */}
             <Route path="/app/interviews" element={<ManageRedirect />} />
             <Route path="/app/interviews/1" element={
               <ProtectedRoute requiredRole="manager" allowVeteran>
                 <Interview1Page />
               </ProtectedRoute>
             } />
             <Route path="/app/interviews/2" element={
               <ProtectedRoute requiredRole="manager" allowVeteran>
                 <Interview2Page />
               </ProtectedRoute>
             } />
              <Route path="/app/interviews/3" element={
                <ProtectedRoute requiredRole="manager" allowVeteran>
                  <Interview3Page />
                </ProtectedRoute>
               } />

               <Route path="/app/interviews/legacy/1" element={
                 <ProtectedRoute requiredRole="manager">
                   <Interview1PageLegacy />
                 </ProtectedRoute>
               } />
               <Route path="/app/interviews/legacy/2" element={
                 <ProtectedRoute requiredRole="manager">
                   <Interview2PageLegacy />
                 </ProtectedRoute>
               } />
               <Route path="/app/interviews/legacy/3" element={
                 <ProtectedRoute requiredRole="manager">
                   <Interview3PageLegacy />
                 </ProtectedRoute>
               } />

               {/* Weekly Manager Meeting */}
               <Route path="/app/manager-meeting" element={
                 <ProtectedRoute requiredRole="manager">
                   <ManagerMeetingPage />
                 </ProtectedRoute>
                } />

                <Route path="/app/roster/sweep" element={
                  <ProtectedRoute requiredRole="manager">
                    <RosterSweepPage />
                  </ProtectedRoute>
                } />



               {/* Weekly 1:1's - redirect to forms */}
               <Route path="/app/weekly-one-on-ones" element={<ManageRedirect />} />

                {/* Today (Manager+) */}
                <Route path="/app/day" element={
                  <ProtectedRoute requiredRole="manager">
                    <ManagerDayPage />
                  </ProtectedRoute>
                } />

                {/* 1:1 Prep */}
                <Route path="/app/one-on-ones/prep" element={
                  <ProtectedRoute requiredRole="manager" allowVeteran>
                    <OneOnOnePrepPage />
                  </ProtectedRoute>
                } />

               {/* Watch-only pitch videos (Manager+) */}
               <Route path="/app/pitch-approvals" element={
                 <ProtectedRoute requiredRole="manager">
                   <PitchApprovalsPage />
                 </ProtectedRoute>
               } />

              {/* Admin - five groups. Old /admin/team links redirect to the owning group. */}
              <Route path="/admin/team" element={<AdminTabRedirect />} />
              {(['people', 'requests', 'money', 'content', 'settings'] as const).map((s) => (
                <Route key={s} path={`/admin/${s}`} element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminTeamPage section={s} />
                  </ProtectedRoute>
                } />
              ))}
              <Route path="/admin" element={<Navigate to="/admin/requests" replace />} />
              <Route path="/admin/inbox" element={<Navigate to="/admin/requests" replace />} />
              <Route path="/admin/reports" element={<Navigate to="/command" replace />} />



               {/* Redirect old Hub/Operations to Calendar */}
               <Route path="/app/operations" element={<Navigate to="/app/events" replace />} />

              {/* Manage: interviews and weekly 1-on-1s for everyone who is not a first-year rep */}
              <Route path="/app/manage" element={
                <ProtectedRoute>
                  <ManageAccessGate><ManagePage /></ManageAccessGate>
                </ProtectedRoute>
              } />
              {/* Hiring: interview forms and onboarding links, the same audience as Manage */}
              <Route path="/app/hiring" element={
                <ProtectedRoute>
                  <ManageAccessGate><HiringPage /></ManageAccessGate>
                </ProtectedRoute>
              } />
              {/* Legacy recruit pipeline routes now point at the unified leads funnel */}
              <Route path="/app/spreadsheets" element={<Navigate to="/app/recruits" replace />} />
              <Route path="/app/recruit-pipeline" element={<Navigate to="/app/recruits" replace />} />
              <Route path="/app/recruiting" element={<Navigate to="/app/recruits" replace />} />
              {/* Redirect old analytics route */}
              <Route path="/app/analytics" element={<Navigate to="/app" replace />} />

              {/* Estimate My Earnings */}
              <Route path="/app/estimate-earnings" element={
                <ProtectedRoute>
                    <VerticalRouteGuard><EstimateEarningsPage /></VerticalRouteGuard>
                </ProtectedRoute>
              } />

              {/* War Room */}
              <Route path="/app/war-room" element={
                <ProtectedRoute>
                    <WarRoomPage />
                </ProtectedRoute>
              } />

              {/* Rep Logistics */}
              <Route path="/app/logistics" element={
                <ProtectedRoute>
                    <RepLogisticsPage />
                </ProtectedRoute>
              } />

              {/* Command reports live on their own route */}
              <Route path="/command" element={
                <ProtectedRoute requiredRole="admin">
                  <CommandCenterPage />
                </ProtectedRoute>
              } />


             {/* Notepad - redirect to Resources */}
             <Route path="/app/notepad" element={<Navigate to="/app/links" replace />} />

             <Route path="/learn" element={<Navigate to="/app/training" replace />} />
             <Route path="/videos" element={<Navigate to="/app/training/videos" replace />} />
             <Route path="/leaderboard" element={<Navigate to="/app/leaderboard" replace />} />

             {/* Catch-all */}
             <Route path="*" element={<NotFound />} />
           </Routes>
           </WorkspaceProvider>
         </Suspense>
       </BrowserRouter>
     </>
   );
 }

 const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RookieViewProvider>
           <AppContent />
        </RookieViewProvider>
      </AuthProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;



/* Pass 159 - the toast layers mount with the shell. Deferring them dropped any
   toast fired during first paint, because neither layer replays a toast that
   was raised before it mounted. */
