import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { Copy, Loader2, Share2, UserPlus } from 'lucide-react';
import { UNIFIED_ROLE_LABEL, inviteSettingsFor, type UnifiedRole } from '@/lib/unifiedRole';
import { createdInviteToken, isDuplicateInviteError } from '@/lib/hiring';

type ExperienceLevel = 'rookie' | 'veteran';

type ManagerOption = {
  user_id: string;
  full_name: string;
  manager_id: string | null;
  team_id: string | null;
};

type InviteRow = {
  id: string;
  token: string | null;
  status: 'Sent' | 'Opened' | 'Joined' | 'Revoked';
  /** Only read to spot an old declined offer, which keeps its label and gets no actions. */
  hiring_status?: string | null;
  first_name: string | null;
  last_name: string | null;
  vertical: string | null;
  team_name: string | null;
  created_at: string;
  expires_at: string;
  inviter_name?: string | null;
  joined_name?: string | null;
  experience_level?: ExperienceLevel | null;
};

interface InviteDialogProps {
  /** Kept for the existing call sites. Managers always invite into their own workspace. */
  managerLocked?: boolean;
  triggerLabel?: string;
  triggerVariant?: 'default' | 'outline' | 'secondary';
}

const VERTICALS = ['Pest', 'Fiber', 'Life'];

export function InviteDialog({ triggerLabel = 'Invite', triggerVariant = 'outline' }: InviteDialogProps) {
  const { role, profile, user } = useAuth();
  const { activeVertical } = useWorkspace();
  const isStaff = role === 'admin' || role === 'owner';

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [vertical, setVertical] = useState<string>(activeVertical || 'Pest');
  // One choice: Rookie, or Manager. Managers, admins and the owner can make either.
  const [linkRole, setLinkRole] = useState<UnifiedRole>('rookie');
  const [madeRole, setMadeRole] = useState<UnifiedRole>('rookie');
  const [madeFirstName, setMadeFirstName] = useState('');
  const [link, setLink] = useState<string | null>(null);
  // A phone that already belongs to someone: the database's own answer stays on screen.
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [rows, setRows] = useState<InviteRow[]>([]);
  const [managerOptions, setManagerOptions] = useState<ManagerOption[]>([]);
  const [selectedManagerId, setSelectedManagerId] = useState('');
  const [managersLoading, setManagersLoading] = useState(false);

  const loadRows = useCallback(async () => {
    const { data } = await (supabase as any).rpc(isStaff ? 'all_invites' : 'my_invites');
    const invites = ((data as InviteRow[]) || []).filter(Boolean);
    if (invites.length === 0) {
      setRows([]);
      return;
    }

    const { data: experienceRows, error: experienceError } = await supabase
      .from('invites')
      .select('id, experience_level')
      .in('id', invites.map((invite) => invite.id));
    if (experienceError) {
      setRows(invites);
      return;
    }

    const levels = new Map<string, ExperienceLevel>();
    for (const row of experienceRows || []) levels.set(row.id, row.experience_level);
    setRows(invites.map((invite) => ({
      ...invite,
      experience_level: levels.get(invite.id) ?? null,
    })));
  }, [isStaff]);

  useEffect(() => {
    if (!open) return;
    setVertical(activeVertical || 'Pest');
    loadRows();
  }, [open, activeVertical, loadRows]);

  useEffect(() => {
    if (!open || !user?.id) return;
    const makeManager = linkRole === 'manager';
    setSelectedManagerId(user.id);
    if (makeManager) {
      setManagerOptions([]);
      setManagersLoading(false);
      return;
    }

    let cancelled = false;
    const loadManagers = async () => {
      setManagersLoading(true);
      const { data: profileRows, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, full_name, manager_id, team_id')
        .eq('archived', false)
        .neq('status', 'nlc');
      if (cancelled) return;

      const activeProfiles = ((profileRows as ManagerOption[] | null) ?? [])
        .filter((person) => person.user_id && person.full_name?.trim());
      const selfRow = activeProfiles.find((person) => person.user_id === user.id);
      const selfOption: ManagerOption = selfRow ?? {
        user_id: user.id,
        full_name: profile?.full_name?.trim() || 'Current user',
        manager_id: null,
        team_id: null,
      };

      if (profilesError) {
        setManagerOptions([selfOption]);
        setManagersLoading(false);
        toast.error('Could not load manager options');
        return;
      }

      let scopedProfiles = activeProfiles;
      if (!isStaff) {
        const [edgesResult, teamsResult] = await Promise.all([
          (supabase as any)
            .from('downline_edges')
            .select('parent_user_id, child_user_id')
            .eq('edge_type', 'manages'),
          supabase
            .from('teams')
            .select('id')
            .eq('retired', false)
            .eq('leader_id', user.id),
        ]);
        if (cancelled) return;

        const childrenByParent = new Map<string, Set<string>>();
        const addChild = (parentId: string | null, childId: string | null) => {
          if (!parentId || !childId || parentId === childId) return;
          const children = childrenByParent.get(parentId) ?? new Set<string>();
          children.add(childId);
          childrenByParent.set(parentId, children);
        };
        for (const edge of (edgesResult.data as { parent_user_id: string; child_user_id: string }[] | null) ?? []) {
          addChild(edge.parent_user_id, edge.child_user_id);
        }
        for (const person of activeProfiles) addChild(person.manager_id, person.user_id);

        const inScope = new Set<string>();
        const visited = new Set<string>([user.id]);
        const queue = [user.id];
        while (queue.length > 0) {
          const parentId = queue.shift()!;
          for (const childId of childrenByParent.get(parentId) ?? []) {
            if (visited.has(childId)) continue;
            visited.add(childId);
            inScope.add(childId);
            queue.push(childId);
          }
        }

        const ledTeamIds = new Set<string>((teamsResult.data ?? []).map((team) => team.id));
        scopedProfiles = activeProfiles.filter((person) =>
          inScope.has(person.user_id) || (person.team_id !== null && ledTeamIds.has(person.team_id))
        );
        if (edgesResult.error || teamsResult.error) toast.error('Could not load all manager options');
      }

      const otherOptions = scopedProfiles
        .filter((person) => person.user_id !== user.id)
        .sort((a, b) => a.full_name.localeCompare(b.full_name));
      setManagerOptions([selfOption, ...otherOptions]);
      setManagersLoading(false);
    };

    void loadManagers();
    return () => {
      cancelled = true;
    };
  }, [open, linkRole, isStaff, user?.id, profile?.full_name]);

  const create = async () => {
    if (!firstName.trim()) {
      toast.error('A first name is needed');
      return;
    }
    setSaving(true);
    setLink(null);
    setDuplicate(null);
    // Manager is saved as role manager with veteran experience; Rookie as rep with rookie experience.
    const settings = inviteSettingsFor(linkRole);
    const makeManager = settings.role === 'manager';
    const inviteParams: Record<string, string | null> = {
      _first_name: firstName.trim(),
      _last_name: lastName.trim() || null,
      _phone: phone.trim() || null,
      _vertical: vertical,
      _team_id: null,
    };
    if (!makeManager) inviteParams._manager_id = selectedManagerId || null;
    const { data, error } = await (supabase as any).rpc(makeManager ? 'create_manager_invite' : 'create_invite', inviteParams);
    if (error) {
      setSaving(false);
      if (isDuplicateInviteError(error.message)) setDuplicate(error.message.trim());
      toast.error('Could not create the invite', { description: error.message });
      return;
    }
    // Every offer, Manager or Rookie, comes back with its link right away.
    const token = createdInviteToken(data);
    if (!token) {
      setSaving(false);
      toast.error('Could not create the invite', { description: 'No link was returned. Please try again.' });
      return;
    }

    setSaving(false);

    setMadeRole(makeManager ? 'manager' : 'rookie');
    setMadeFirstName(firstName.trim());
    setLink(`${window.location.origin}/invite/${token}`);
    setLastName('');
    setPhone('');
    loadRows();
  };

  const revoke = async (id: string) => {
    const { error } = await (supabase as any).rpc('revoke_invite', { _id: id });
    if (error) {
      toast.error('Could not revoke that invite');
      return;
    }
    loadRows();
  };

  const copyLink = async (url: string) => {
    await navigator.clipboard.writeText(url);
    toast.success('Link copied');
  };

  const shareLink = async (url: string) => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Trinity invite', text: `Here is your Trinity invite: ${url}`, url });
        return;
      } catch {
        return;
      }
    }
    await copyLink(url);
  };

  const chipTone = (status: InviteRow['status']) =>
    status === 'Joined'
      ? 'border-primary/40 bg-primary/10 text-primary'
      : status === 'Revoked'
        ? 'border-border bg-muted/40 text-muted-foreground'
        : 'border-border bg-surface text-foreground';

  return (
    <Dialog open={open} onOpenChange={(next) => {
      setOpen(next);
      if (!next) {
        setLink(null);
        setDuplicate(null);
        setFirstName('');
        setLinkRole('rookie');
        setMadeFirstName('');
        setSelectedManagerId(user?.id ?? '');
      }
    }}>
      <DialogTrigger asChild>
        <Button variant={triggerVariant} size="sm" className="min-h-11">
          <UserPlus className="mr-2 h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Invite by link</DialogTitle>
          <DialogDescription>
            This makes a single use signup link. You send it yourself, we send no text message.
            {' A Manager link makes a manager account right away. A Rookie link makes a rookie under you.'}
          </DialogDescription>
        </DialogHeader>

        {link ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <p className="text-sm font-medium text-foreground">
                For {madeFirstName}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{UNIFIED_ROLE_LABEL[madeRole]} signup link</p>
              <p className="mt-2 break-all text-base font-semibold leading-snug text-foreground">{link}</p>
              <p className="mt-2 text-xs text-muted-foreground">Single use, good for 7 days</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button className="min-h-11 flex-1" onClick={() => shareLink(link)}>
                <Share2 className="mr-2 h-4 w-4" /> Share
              </Button>
              <Button variant="outline" className="min-h-11 flex-1" onClick={() => copyLink(link)}>
                <Copy className="mr-2 h-4 w-4" /> Copy
              </Button>
              <Button variant="ghost" className="min-h-11" onClick={() => setLink(null)}>
                Invite someone else
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <Label>Role</Label>
              <Select value={linkRole} onValueChange={(value) => setLinkRole(value as UnifiedRole)}>
                <SelectTrigger className="min-h-11" aria-label="Role"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="rookie">{UNIFIED_ROLE_LABEL.rookie}</SelectItem>
                  <SelectItem value="manager">{UNIFIED_ROLE_LABEL.manager}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="invite-first">First name</Label>
                <Input
                  id="invite-first"
                  className="min-h-11"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="invite-last">Last name (optional)</Label>
                <Input
                  id="invite-last"
                  className="min-h-11"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
            </div>

            {linkRole !== 'manager' && (
              <div>
                <Label>Reports directly to</Label>
                <Select
                  value={selectedManagerId}
                  onValueChange={setSelectedManagerId}
                  disabled={managersLoading && managerOptions.length === 0}
                >
                  <SelectTrigger className="min-h-11" aria-label="Reports directly to">
                    <SelectValue placeholder={managersLoading ? 'Loading managers...' : 'Select a manager'} />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {managerOptions.map((manager) => (
                      <SelectItem key={manager.user_id} value={manager.user_id}>
                        {manager.user_id === user?.id ? `Me (${manager.full_name})` : manager.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label htmlFor="invite-phone">Phone</Label>
              <Input
                id="invite-phone"
                type="tel"
                className="min-h-11"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div>
              <Label>Workspace</Label>
              <Select value={vertical} onValueChange={setVertical}>
                <SelectTrigger className="min-h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {VERTICALS.map((v) => (
                    <SelectItem key={v} value={v}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {duplicate && (
              <p role="alert" data-testid="invite-duplicate-alert" className="break-words rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive">
                {duplicate}
              </p>
            )}

            <Button onClick={create} disabled={saving} className="min-h-11 w-full">
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create signup link
            </Button>
          </div>
        )}

        <div className="mt-2 border-t border-border pt-4">
          <p className="text-sm font-medium text-foreground">{isStaff ? 'All invites' : 'Your invites'}</p>
          {rows.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No invites yet.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {rows.map((r) => (
                <li key={r.id} className="rounded-xl border border-border p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-foreground">
                        {[r.first_name, r.last_name].filter(Boolean).join(' ') || 'No name'}
                        {r.vertical ? ` · ${r.vertical}` : ''}
                        {r.team_name ? ` · ${r.team_name}` : ''}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {r.inviter_name ? `From ${r.inviter_name} · ` : ''}
                        {r.status === 'Joined'
                          ? `Joined as ${r.joined_name || 'a new member'}`
                          : `Expires ${new Date(r.expires_at).toLocaleDateString()}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {r.experience_level && (
                        <span className="rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-semibold text-foreground">
                          {UNIFIED_ROLE_LABEL[r.experience_level === 'veteran' ? 'manager' : 'rookie']}
                        </span>
                      )}
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${chipTone(r.hiring_status === 'Declined' ? 'Revoked' : r.status)}`}>
                        {r.hiring_status === 'Declined' ? 'Declined' : r.status}
                      </span>
                      {r.token && r.hiring_status !== 'Declined' && (r.status === 'Sent' || r.status === 'Opened') && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="min-h-11"
                            onClick={() => copyLink(`${window.location.origin}/invite/${r.token}`)}
                          >
                            Copy
                          </Button>
                          <Button variant="ghost" size="sm" className="min-h-11" onClick={() => revoke(r.id)}>
                            Revoke
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default InviteDialog;
