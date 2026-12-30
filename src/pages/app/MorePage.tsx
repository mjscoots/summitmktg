import { useNavigate } from 'react-router-dom';
import { ChevronRight, LogOut, MessageSquare } from 'lucide-react';
import { FeedbackDialog } from '@/components/feedback/FeedbackDialog';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { sidebarNav, ownerTabRow, type NavDest } from '@/lib/appNav';
import { WorkspaceSegmented } from '@/components/workspace/WorkspaceSegmented';
import { InstallAppHint } from '@/components/shared/InstallAppHint';
import { ViewAsSwitcher } from '@/components/layout/ViewAsSwitcher';


/**
 * More: everything the phone bar does not carry, grouped by the job it belongs
 * to. Each group collapses, the first one opens by default, and the open state
 * is remembered per group. Manage is one plain row after the groups, never a group.
 */
function PlainRow({ item, onOpen }: { item: NavDest; onOpen: (path: string) => void }) {
  return (
    <button
      onClick={() => onOpen(item.path)}
      data-nav-row={item.key}
      className="press flex min-h-[60px] w-full items-center gap-4 rounded bg-card px-5 py-3 text-left transition-colors hover:bg-secondary"
    >
      <span
        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[var(--radius-sm)]"
        style={{ background: 'hsl(var(--secondary))', color: 'hsl(var(--primary))' }}
      >
        <item.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1 text-[15px] text-foreground">{item.label}</span>
      <ChevronRight className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
    </button>
  );
}

export default function MorePage() {
  const navigate = useNavigate();
  const { role, realRole, isViewingAs, profile, signOut } = useAuth();
  const { activeVertical } = useWorkspace();
  const nav = sidebarNav(activeVertical, role, profile?.experience);
  const ownerTab = ownerTabRow(realRole, isViewingAs);
  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl space-y-8 px-5 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] pt-8 md:space-y-12 md:px-8 md:pt-12 lg:pb-12">
        <PageHeader title="More" context="Every other place in the app." />

        <InstallAppHint />

        <div className="lg:hidden">
          <WorkspaceSegmented />
        </div>

        {/* Dec 30 2026 order: Home, Learn, Ask Trinity, Chat, Events, Leaderboard, Manage, gap, Members, Profile, Settings, then gold OWNER. */}
        <div className="space-y-2" data-more-main>
          {nav.main.map((item) => <PlainRow key={item.key} item={item} onOpen={navigate} />)}
        </div>

        <div className="space-y-2 border-t border-border/60 pt-6" data-more-members>
          {nav.afterGap.map((item) => <PlainRow key={item.key} item={item} onOpen={navigate} />)}
        </div>

        <div className="space-y-2 border-t border-border/60 pt-6" data-more-account>
          <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Account</p>
          {nav.account.map((item) => <PlainRow key={item.key} item={item} onOpen={navigate} />)}
        </div>

        <ViewAsSwitcher />

        <FeedbackDialog
          trigger={
            <button className="w-full rounded bg-card p-5 text-left transition-colors hover:bg-secondary">
              <span className="flex items-center gap-3">
                <MessageSquare className="h-[18px] w-[18px] text-muted-foreground" strokeWidth={1.75} />
                <span className="text-[15px] text-foreground">Report an issue or idea</span>
              </span>
              <span className="mt-1 block pl-[30px] text-[13px] text-muted-foreground">
                Bugs, ideas, or anything confusing. We read every one.
              </span>
            </button>
          }
        />

        <button
          onClick={async () => {
            await signOut();
            navigate('/');
          }}
          className="flex min-h-[60px] w-full items-center gap-4 rounded bg-card px-5 text-left text-[15px] text-muted-foreground transition-colors hover:bg-secondary"
        >
          <LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} />
          Log out
        </button>
        {ownerTab && (
          <button
            onClick={() => navigate(ownerTab.path)}
            data-nav-row="owner"
            data-owner-tab
            className="flex min-h-[60px] w-full items-center gap-4 rounded border border-[#FFD700]/60 bg-[#FFD700]/15 px-5 py-3 text-left transition-colors hover:bg-[#FFD700]/25"
          >
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[#FFD700]/25 text-[#FFD700]">
              <ownerTab.icon className="h-[18px] w-[18px]" strokeWidth={2} />
            </span>
            <span className="min-w-0 flex-1 text-[15px] font-bold tracking-wide text-[#FFD700]">{ownerTab.label}</span>
            <ChevronRight className="h-4 w-4 flex-shrink-0 text-[#FFD700]" />
          </button>
        )}

      </div>
    </AppLayout>
  );
}
