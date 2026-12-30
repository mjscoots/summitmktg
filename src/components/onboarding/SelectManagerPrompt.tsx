import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ManagerOption {
  user_id: string;
  full_name: string | null;
  office_name?: string | null;
  team_name?: string | null;
}

const OTHER_MANAGER = 'other';

/** A required manager choice after a rep enters the app. */
export function SelectManagerPrompt() {
  const { user, profile, realRole, refreshProfile } = useAuth();
  const [managers, setManagers] = useState<ManagerOption[]>([]);
  const [managersLoading, setManagersLoading] = useState(false);
  const [managersError, setManagersError] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [otherName, setOtherName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const userId = user?.id;
  const shouldShow = Boolean(
    user &&
    profile &&
    realRole !== 'owner' &&
    realRole !== 'admin' &&
    !profile.manager_id &&
    (!profile.recruiter?.trim() || profile.recruiter.trim().toLowerCase() === 'pillars')
  );

  useEffect(() => {
    if (!shouldShow) return;
    let cancelled = false;
    setManagersLoading(true);
    setManagersError(false);

    void Promise.all([
      supabase.rpc('get_workspace_mentionables'),
      supabase.rpc('get_manager_directory'),
      supabase.from('teams').select('id, name, leader_id').eq('retired', false),
    ]).then(([mentionablesResult, directoryResult, teamsResult]) => {
      if (cancelled) return;

      const teamNames = new Map<string, string>();
      for (const team of teamsResult.data || []) {
        if (team.leader_id && team.name) teamNames.set(team.leader_id, team.name);
      }

      const merged = new Map<string, ManagerOption>();
      for (const person of mentionablesResult.data || []) {
        if (person.user_id) {
          merged.set(person.user_id, {
            user_id: person.user_id,
            full_name: person.full_name,
          });
        }
      }

      const directoryRows = (directoryResult.data as unknown as ManagerOption[] | null) || [];
      for (const manager of directoryRows) {
        if (!manager.user_id) continue;
        const existing = merged.get(manager.user_id);
        merged.set(manager.user_id, {
          user_id: manager.user_id,
          full_name: manager.full_name?.trim() ? manager.full_name : existing?.full_name || null,
          office_name: manager.office_name || existing?.office_name || null,
        });
      }

      const options = Array.from(merged.values())
        .filter((manager) => manager.user_id !== userId && manager.full_name?.trim())
        .map((manager) => ({
          ...manager,
          team_name: teamNames.get(manager.user_id) || null,
        }))
        .sort((a, b) => {
          const aIsMathew = a.full_name?.trim().toLowerCase() === 'mathew joyce';
          const bIsMathew = b.full_name?.trim().toLowerCase() === 'mathew joyce';
          if (aIsMathew !== bIsMathew) return aIsMathew ? -1 : 1;

          const aIsLeader = Boolean(a.team_name);
          const bIsLeader = Boolean(b.team_name);
          if (aIsLeader !== bIsLeader) return aIsLeader ? -1 : 1;

          return (a.full_name || '').localeCompare(b.full_name || '');
        });

      setManagers(options);
      setManagersError(Boolean(mentionablesResult.error && directoryResult.error));
      setManagersLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [shouldShow, userId]);

  const selectedManager = managers.find((manager) => manager.user_id === selectedId);
  const chosenName = selectedId === OTHER_MANAGER
    ? otherName.trim()
    : selectedManager?.full_name?.trim() || '';

  const saveManager = async () => {
    if (!profile || !chosenName || isSaving) return;
    setIsSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ recruiter: chosenName })
      .eq('user_id', profile.user_id);

    if (error) {
      setIsSaving(false);
      toast.error('Could not save your manager. Please try again.');
      return;
    }

    await refreshProfile();
    setIsSaving(false);
    toast.success('Manager saved.');
  };

  if (!shouldShow) return null;

  return (
    <Dialog open onOpenChange={() => {}}>
      <DialogContent
        className="max-h-[85vh] overflow-y-auto sm:max-w-md [&>button.absolute]:hidden"
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Select your manager</DialogTitle>
          <DialogDescription>
            Pick your direct manager. If they are not listed yet, choose Other and type their name.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {managersLoading && (
            <div className="flex justify-center py-4">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
          {managersError && (
            <p className="text-sm text-muted-foreground">
              Could not load the manager list. Choose Other to type a name.
            </p>
          )}
          {managers.map((manager) => {
            const selected = selectedId === manager.user_id;
            return (
              <button
                key={manager.user_id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedId(manager.user_id)}
                className={`flex min-h-12 w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${
                  selected
                    ? 'border-primary bg-primary/10 text-foreground'
                    : 'border-border/50 bg-card/40 text-foreground hover:bg-card/70'
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {manager.full_name || 'Unnamed manager'}
                  </span>
                  {manager.office_name && manager.office_name !== manager.team_name && (
                    <span className="block truncate text-xs text-muted-foreground">
                      {manager.office_name}
                    </span>
                  )}
                </span>
                {selected && <Check className="ml-3 h-4 w-4 shrink-0 text-primary" />}
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={selectedId === OTHER_MANAGER}
            onClick={() => setSelectedId(OTHER_MANAGER)}
            className={`flex min-h-12 w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
              selectedId === OTHER_MANAGER
                ? 'border-primary bg-primary/10 text-foreground'
                : 'border-border/50 bg-card/40 text-foreground hover:bg-card/70'
            }`}
          >
            Other
            {selectedId === OTHER_MANAGER && <Check className="h-4 w-4 text-primary" />}
          </button>
          {selectedId === OTHER_MANAGER && (
            <div>
              <label htmlFor="other-manager-name" className="sr-only">Manager name</label>
              <Input
                id="other-manager-name"
                value={otherName}
                onChange={(event) => setOtherName(event.target.value)}
                placeholder="Type your manager's name"
                className="min-h-12"
                autoFocus
              />
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Button
            type="button"
            disabled={!chosenName || isSaving}
            onClick={() => void saveManager()}
            className="min-h-11 w-full bg-[#FF6A00] text-[#0A0A0A] hover:bg-[#FF6A00]/90"
          >
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save manager
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default SelectManagerPrompt;
