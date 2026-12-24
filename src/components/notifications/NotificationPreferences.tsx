import { forgetShared } from '@/lib/sharedRequest';
import { NOTIFICATION_PREFS_KEY } from '@/hooks/useNotificationPreferences';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Loader2 } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { PushToggle } from './PushToggle';


interface Preferences {
  new_leads: boolean;
  lead_expiry: boolean;
  announcements: boolean;
  training_quiz: boolean;
  calendar_events: boolean;
  leaderboard: boolean;
  chat_mentions: boolean;
  bootcamp_reminders: boolean;
  streak_milestones: boolean;
}

const PREF_LABELS: { key: keyof Preferences; label: string; description: string }[] = [
  { key: 'chat_mentions', label: 'Chat messages', description: 'On: you are alerted about unread messages in the rooms you have not muted.' },
  { key: 'calendar_events', label: 'Event reminders', description: 'On: you are reminded about events you are expected at, including blitz spots.' },
  { key: 'announcements', label: 'Announcements', description: 'On: you are notified when a new announcement is posted.' },
  { key: 'new_leads', label: 'New leads', description: 'On: you are notified when a lead lands on the Lead Board unclaimed.' },
  { key: 'lead_expiry', label: 'Lead expiry warnings', description: 'On: you are warned before a lead you claimed is released back to the board.' },
  { key: 'training_quiz', label: 'Training', description: 'On: you are notified about training progress on your own account and your reps.' },
  { key: 'leaderboard', label: 'Leaderboard', description: 'On: you are notified about your weekly rank changes.' },
  { key: 'bootcamp_reminders', label: 'Summer Checklist', description: 'On: you are reminded about Summer Checklist steps you have not finished.' },
  { key: 'streak_milestones', label: 'Streak milestones', description: 'On: you are notified when your daily login streak hits a milestone.' },
];


const DEFAULTS: Preferences = {
  new_leads: true,
  lead_expiry: true,
  announcements: true,
  training_quiz: true,
  calendar_events: true,
  leaderboard: true,
  chat_mentions: true,
  bootcamp_reminders: true,
  streak_milestones: true,
};


export function NotificationPreferences() {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState<Preferences>(DEFAULTS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;

    const load = async () => {
      // my_notification_prefs() writes the sensible defaults on first read.
      const { data } = await (supabase as any).rpc('my_notification_prefs');

      if (data && !data.error) {
        setPrefs({
          new_leads: data.new_leads ?? true,
          lead_expiry: data.lead_expiry ?? true,
          announcements: data.announcements ?? true,
          training_quiz: data.training_quiz ?? true,
          calendar_events: data.calendar_events ?? true,
          leaderboard: data.leaderboard ?? true,
          chat_mentions: data.chat_mentions ?? true,
          bootcamp_reminders: data.bootcamp_reminders ?? true,
          streak_milestones: data.streak_milestones ?? true,
        });
      }
      setIsLoading(false);
    };

    load();
  }, [user?.id]);


  const handleToggle = async (key: keyof Preferences) => {
    if (!user?.id) return;

    const newValue = !prefs[key];
    setIsSaving(key);
    setPrefs(prev => ({ ...prev, [key]: newValue }));

    try {
      // Upsert the row
      const { error } = await supabase
        .from('notification_preferences')
        .upsert(
          { user_id: user.id, [key]: newValue } as any,
          { onConflict: 'user_id' }
        );

      if (error) throw error;
      // Every screen reads the new setting on its next look.
      forgetShared(NOTIFICATION_PREFS_KEY);
      toast.success(`${newValue ? 'Enabled' : 'Disabled'} ${PREF_LABELS.find(p => p.key === key)?.label} notifications`);
    } catch (err) {
      // Revert on error
      setPrefs(prev => ({ ...prev, [key]: !newValue }));
      toast.error('Failed to update preference');
      console.error(err);
    } finally {
      setIsSaving(null);
    }
  };

  if (isLoading) {
    return (
      <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111113] [.light_&]:border-border [.light_&]:bg-card" role="status" aria-label="Loading">
        <div className="divide-y divide-white/[0.06] [.light_&]:divide-border" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-between px-4 py-4">
              <div className="h-3 w-1/3 animate-pulse rounded bg-foreground/[0.06]" />
              <div className="h-5 w-9 animate-pulse rounded-full bg-foreground/[0.06]" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section aria-label="Notification preferences">
      <p className="mb-3 text-[13px] leading-5 text-muted-foreground">
        Every switch below is live. Turn one off and that kind of notification stops for your account.
      </p>
      <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111113] [.light_&]:border-border [.light_&]:bg-card">
        <div className="divide-y divide-white/[0.06] [.light_&]:divide-border">
          <div className="px-2">
            <PushToggle />
          </div>

          {PREF_LABELS.map(({ key, label, description }) => (
            <div
              key={key}
              className="flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-white/[0.04] [.light_&]:hover:bg-muted/40"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold leading-5 text-foreground">{label}</p>
                <p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">{description}</p>
              </div>
              <div className="flex flex-shrink-0 items-center gap-2">
                {isSaving === key && (
                  <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                )}
                <Switch
                  checked={prefs[key]}
                  onCheckedChange={() => handleToggle(key)}
                  disabled={isSaving === key}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
