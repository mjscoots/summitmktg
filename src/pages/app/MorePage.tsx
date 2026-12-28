import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, LogOut, MessageSquare } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { FeedbackDialog } from '@/components/feedback/FeedbackDialog';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { hiringRow, manageRow, moreGroups, moreTopRows, ownerAccessRow, phoneBar, type NavDest } from '@/lib/appNav';
import { WorkspaceSegmented } from '@/components/workspace/WorkspaceSegmented';
import { InstallAppHint } from '@/components/shared/InstallAppHint';
import { ViewAsSwitcher } from '@/components/layout/ViewAsSwitcher';

const storeKey = (title: string) => `more:open:${title.toLowerCase().replace(/\s+/g, '-')}`;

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
  const { role, profile, signOut } = useAuth();
  const { activeVertical } = useWorkspace();
  const topRows = moreTopRows(role, profile?.experience);
  const manage = manageRow(role, profile?.experience);
  const ownerAccess = ownerAccessRow(role);
  const hiring = hiringRow(role, profile?.experience);
  // Places already on the phone bar or in the first rows are not listed twice.
  const shownElsewhere = new Set([...phoneBar(), ...topRows].map((item) => item.path));
  const groups = moreGroups(activeVertical, role, profile?.experience)
    .map((group) => ({ ...group, items: group.items.filter((item) => !shownElsewhere.has(item.path)) }))
    .filter((group) => group.items.length > 0);

  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    const next: Record<string, boolean> = {};
    groups.forEach((g, i) => {
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(storeKey(g.title));
      } catch {
        stored = null;
      }
      next[g.title] = stored === null ? i === 0 : stored === '1';
    });
    return next;
  });

  const toggle = useCallback((title: string) => {
    setOpen((prev) => {
      const value = !prev[title];
      try {
        localStorage.setItem(storeKey(title), value ? '1' : '0');
      } catch {
        // A private window with no storage still toggles for this visit.
      }
      return { ...prev, [title]: value };
    });
  }, []);

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl space-y-8 px-5 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] pt-8 md:space-y-12 md:px-8 md:pt-12 lg:pb-12">
        <PageHeader title="More" context="Every other place in the app." />

        <InstallAppHint />

        <div className="lg:hidden">
          <WorkspaceSegmented />
        </div>

        <div className="space-y-2">
          {topRows.map((item) => <PlainRow key={item.key} item={item} onOpen={navigate} />)}
        </div>

        <div className="motion-stagger space-y-8">
        {groups.map((group) => {
          const isOpen = Boolean(open[group.title]);
          return (
            <Collapsible
              key={group.title}
              open={isOpen}
              onOpenChange={() => toggle(group.title)}
              className="space-y-2"
            >
              <CollapsibleTrigger className="press flex min-h-[60px] w-full items-center gap-4 rounded bg-card px-5 text-left transition-colors hover:bg-secondary">
                <span className="flex-1 truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {group.title}
                </span>
                <span className="text-[13px] tabular-nums text-muted-foreground">{group.items.length}</span>
                <ChevronRight
                  className={
                    'h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform duration-200 ' +
                    (isOpen ? 'rotate-90' : '')
                  }
                />
              </CollapsibleTrigger>

              <CollapsibleContent className="overflow-hidden data-[state=open]:collapse-open data-[state=closed]:collapse-closed">
                <div className="space-y-2">
                  {group.items.map((item) => (
                    <button
                      key={item.key}
                      onClick={() => navigate(item.path)}
                      data-nav-row={item.key}
                      className={
                        'press flex min-h-[60px] w-full items-center gap-4 rounded bg-card px-5 py-3 text-left transition-colors hover:bg-secondary'
                      }
                    >
                      <span
                        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[var(--radius-sm)]"
                        style={{
                          background: 'hsl(var(--secondary))',
                          color: 'hsl(var(--primary))',
                        }}
                      >
                        <item.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                      </span>
                      <span className="min-w-0 flex-1" data-nav-label={item.key}>
                        <span className="flex items-center gap-2 text-[15px] text-foreground">
                          {item.label}
                        </span>
                        {item.purpose && (
                          <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
                            {item.purpose}
                          </span>
                        )}
                      </span>
                      <ChevronRight className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              </CollapsibleContent>
            </Collapsible>
          );
        })}
        </div>

        {hiring && <PlainRow item={hiring} onOpen={navigate} />}

        {ownerAccess && <PlainRow item={ownerAccess} onOpen={navigate} />}

        {manage && <PlainRow item={manage} onOpen={navigate} />}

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
      </div>
    </AppLayout>
  );
}
