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

type ExperienceLevel = 'rookie' | 'veteran';

type InviteRow = {
  id: string;
  token: string;
  status: 'Sent' | 'Opened' | 'Joined' | 'Revoked';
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
  const { role } = useAuth();
  const { activeVertical } = useWorkspace();
  const isStaff = role === 'admin' || role === 'owner';

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [vertical, setVertical] = useState<string>(activeVertical || 'Pest');
  const [teamId, setTeamId] = useState<string>('');
  // Only the owner and admins can make a manager link. Managers always make rookie links.
  const [linkRole, setLinkRole] = useState<'rookie' | 'manager'>('rookie');
  const [madeRole, setMadeRole] = useState<'rookie' | 'manager'>('rookie');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('rookie');
  const [madeFirstName, setMadeFirstName] = useState('');
  const [madeExperienceLevel, setMadeExperienceLevel] = useState<ExperienceLevel | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [teams, setTeams] = useState<{ id: string; name: string }[]>([]);
  const [rows, setRows] = useState<InviteRow[]>([]);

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
    (async () => {
      const { data } = await supabase.from('teams').select('id, name').order('name');
      setTeams(data || []);
      loadRows();
    })();
  }, [open, activeVertical, loadRows]);

  const create = async () => {
    if (!firstName.trim()) {
      toast.error('A first name is needed');
      return;
    }
    setSaving(true);
    setLink(null);
    setMadeExperienceLevel(null);
    const makeManager = isStaff && linkRole === 'manager';
    const { data, error } = await (supabase as any).rpc(makeManager ? 'create_manager_invite' : 'create_invite', {
      _first_name: firstName.trim(),
      _last_name: lastName.trim() || null,
      _phone: phone.trim() || null,
      _vertical: vertical,
      _team_id: teamId || null,
    });
    if (error) {
      setSaving(false);
      toast.error('Could not create the invite', { description: error.message });
      return;
    }
    const token = (data as { token?: string } | null)?.token;
    if (!token) {
      setSaving(false);
      toast.error('Could not create the invite');
      return;
    }

    let experienceSaved = false;
    try {
      const { data: savedRows, error: saveExperienceError } = await supabase
        .from('invites')
        .update({ experience_level: experienceLevel })
        .eq('token', token)
        .select('id, experience_level');
      experienceSaved = !saveExperienceError && (savedRows || []).some(
        (row) => row.experience_level === experienceLevel,
      );
    } catch {
      experienceSaved = false;
    }
    setSaving(false);
    if (!experienceSaved) toast.error('Could not save rookie/veteran on this invite');

    setMadeRole(makeManager ? 'manager' : 'rookie');
    setMadeFirstName(firstName.trim());
    setMadeExperienceLevel(experienceSaved ? experienceLevel : null);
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
        setFirstName('');
        setExperienceLevel('rookie');
        setMadeExperienceLevel(null);
        setMadeFirstName('');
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
            {isStaff
              ? ' A manager link makes a manager once they sign the paperwork. A rookie link makes a rookie under you.'
              : ' Whoever opens it creates a rookie account under you.'}
          </DialogDescription>
        </DialogHeader>

        {link ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <p className="text-sm font-medium text-foreground">
                For {madeFirstName}
                {madeExperienceLevel ? ` · ${madeExperienceLevel === 'veteran' ? 'Veteran' : 'Rookie'}` : ''}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{madeRole === 'manager' ? 'Manager signup link' : 'Rookie signup link'}</p>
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
            {isStaff && (
              <div>
                <Label>Link type</Label>
                <Select value={linkRole} onValueChange={(value) => setLinkRole(value as 'rookie' | 'manager')}>
                  <SelectTrigger className="min-h-11" aria-label="Link type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="rookie">Rookie signup link</SelectItem>
                    <SelectItem value="manager">Manager signup link</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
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

            <div>
              <Label>Is this person a rookie or a veteran?</Label>
              <Select value={experienceLevel} onValueChange={(value) => setExperienceLevel(value as ExperienceLevel)}>
                <SelectTrigger className="min-h-11" aria-label="Is this person a rookie or a veteran?">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="rookie">Rookie</SelectItem>
                  <SelectItem value="veteran">Veteran</SelectItem>
                </SelectContent>
              </Select>
            </div>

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

            <div>
              <Label>Team (optional)</Label>
              <Select value={teamId} onValueChange={setTeamId}>
                <SelectTrigger className="min-h-11"><SelectValue placeholder="No team" /></SelectTrigger>
                <SelectContent>
                  {teams.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button onClick={create} disabled={saving} className="min-h-11 w-full">
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isStaff && linkRole === 'manager' ? 'Create manager signup link' : 'Create signup link'}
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
                          {r.experience_level === 'veteran' ? 'Veteran' : 'Rookie'}
                        </span>
                      )}
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${chipTone(r.status)}`}>
                        {r.status}
                      </span>
                      {(r.status === 'Sent' || r.status === 'Opened') && (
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
