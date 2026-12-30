import { Link } from 'react-router-dom';
import { ChevronRight, FileSignature, UserPlus, Users, ClipboardList, Shield, BarChart3, Settings, CalendarClock, Video, Network, type LucideIcon } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { cn } from '@/lib/utils';
import { OBSIDIAN } from '@/lib/obsidian';

interface OwnerTool {
  label: string;
  description: string;
  to: string;
  icon: LucideIcon;
}

/** Every owner view and tool, in one place. The route refuses anyone who is not the owner. */
const OWNER_TOOLS: { group: string; items: OwnerTool[] }[] = [
  {
    group: 'Contracts and hiring',
    items: [
      { label: 'Owner Access', description: 'Every signed contract, and who has not signed yet.', to: '/app/owner-access', icon: FileSignature },
      { label: 'Hiring', description: 'Interview forms, and every onboarding link.', to: '/app/hiring', icon: UserPlus },
      { label: 'All invites', description: 'Every onboarding link, with its status.', to: '/app/hiring?tab=onboard', icon: ClipboardList },
    ],
  },
  {
    group: 'People',
    items: [
      { label: 'Members', description: 'All members, grouped by their direct manager.', to: '/app/team', icon: Users },
      { label: 'Manage', description: 'Your reps, training progress and analytics.', to: '/app/manage', icon: BarChart3 },
      { label: 'Admin: People', description: 'Accounts, roles and archived people.', to: '/admin/people', icon: Users },
      { label: 'Admin: Requests', description: 'Decisions waiting on you.', to: '/admin/requests', icon: ClipboardList },
      { label: 'My tree', description: 'The structure under you.', to: '/app/tree', icon: Network },
    ],
  },
  {
    group: 'Admin tools',
    items: [
      { label: 'Admin: Money', description: 'Money settings and imports.', to: '/admin/money', icon: BarChart3 },
      { label: 'Admin: Content', description: 'Training content and announcements.', to: '/admin/content', icon: Video },
      { label: 'Admin: Settings', description: 'App settings.', to: '/admin/settings', icon: Settings },
      { label: 'Command center', description: 'Reports across Summit Trinity.', to: '/command', icon: Shield },
      { label: 'Manager meeting', description: 'Weekly manager meeting submissions.', to: '/app/manager-meeting', icon: CalendarClock },
      { label: 'Settings', description: 'How the app looks and what it tells you.', to: '/app/settings', icon: Settings },
    ],
  },
];

export default function OwnerHubPage() {
  return (
    <AppLayout>
      <main className={cn('mx-auto min-w-0 w-full max-w-3xl overflow-x-hidden px-4 py-6 sm:px-6', OBSIDIAN.page)} data-owner-hub>
        <PageHeader title="OWNER" context="Every owner view and tool. Only you can open this." className="border-none pb-0" />
        <div className="mt-5 space-y-6">
          {OWNER_TOOLS.map((group) => (
            <section key={group.group} aria-label={group.group} className="space-y-2">
              <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-[#FFD700]">{group.group}</p>
              <div className={cn('overflow-hidden', OBSIDIAN.card)}>
                <ul className={OBSIDIAN.divide}>
                  {group.items.map((item) => (
                    <li key={item.to}>
                      <Link to={item.to} className="flex min-h-[60px] items-center gap-4 px-4 py-3 transition-colors hover:bg-white/[0.03]">
                        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-[#FFD700]/15 text-[#FFD700]">
                          <item.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-semibold text-foreground">{item.label}</span>
                          <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{item.description}</span>
                        </span>
                        <ChevronRight className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
        </div>
      </main>
    </AppLayout>
  );
}
