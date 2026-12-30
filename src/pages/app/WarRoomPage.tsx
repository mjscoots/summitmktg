import { useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { useAuth } from '@/hooks/useAuth';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { PageHeader } from '@/components/layout/PageHeader';
import { Link } from 'react-router-dom';
import { Activity, Users, Clock, UserPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DownlineTab } from '@/components/warroom/DownlineTab';
import { PulseTab } from '@/components/warroom/PulseTab';
import { ActivityTab } from '@/components/warroom/ActivityTab';

type WarRoomTab = 'downline' | 'pulse' | 'activity';

const TABS: { id: WarRoomTab; label: string; icon: typeof Activity }[] = [
  { id: 'downline', label: 'Downline', icon: Users },
  { id: 'pulse', label: 'Pulse', icon: Activity },
  { id: 'activity', label: 'Activity', icon: Clock },
];

export default function WarRoomPage() {
  const { user, profile } = useAuth();
  const [activeTab, setActiveTab] = useState<WarRoomTab>('downline');

  return (
    <AppLayout>
      <div className="phone-bar-clear h-full overflow-y-auto">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <PageBackButton to="/app/team" label="Members" />

          <PageHeader
            title="Team stats"
            context="Training, progress and accountability across your teams."
            action={
              <Link
                to="/app/hiring?tab=onboard"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/25 bg-primary/10 px-4 text-sm font-semibold text-primary"
              >
                <UserPlus className="h-4 w-4" strokeWidth={1.75} />
                Onboard new reps
              </Link>
            }
            className="mb-6"
          />

          {/* Tab Bar */}
          <div className="p-1 bg-muted/50 rounded-xl mb-6 border border-border/30">
            <div className="flex">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-semibold rounded-lg transition-all duration-200",
                      activeTab === tab.id
                        ? "bg-card text-foreground shadow-md shadow-primary/10 border border-border/50"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className={cn("w-3.5 h-3.5", activeTab === tab.id && "text-primary")} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {activeTab === 'downline' && <DownlineTab managerName={profile?.full_name || ''} userId={user?.id || ''} />}
          {activeTab === 'pulse' && <PulseTab managerName={profile?.full_name || ''} userId={user?.id || ''} />}
          {activeTab === 'activity' && <ActivityTab managerName={profile?.full_name || ''} userId={user?.id || ''} />}
        </div>
      </div>
    </AppLayout>
  );
}
