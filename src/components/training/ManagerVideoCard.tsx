import { useState } from 'react';
import { CheckCircle2, Video } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { isManagerOrAbove } from '@/lib/roles';
import { OBSIDIAN } from '@/lib/obsidian';
import { cn } from '@/lib/utils';
import { BootcampVideoUpload } from '@/components/bootcamp/BootcampVideoUpload';

/**
 * Managers do not go through rookie training. They send in one manager video instead.
 * It is never a lock: nothing in the app waits on it.
 */
export function ManagerVideoCard({ className }: { className?: string }) {
  const { user, profile, role, realRole, isViewingAs, refreshProfile } = useAuth();
  const saved = (profile as { manager_video_url?: string | null } | null)?.manager_video_url ?? null;
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);

  // The owner reviews these and has nothing to send in.
  if (!user || !isManagerOrAbove(role) || role === 'owner' || (realRole === 'owner' && !isViewingAs)) return null;

  async function save(path: string) {
    if (!user || isViewingAs) return;
    setSaving(true);
    const { error } = await supabase.from('profiles').update({ manager_video_url: path } as never).eq('user_id', user.id);
    setSaving(false);
    if (error) {
      toast.error('Your video uploaded but did not save to your profile. Try again.');
      return;
    }
    await refreshProfile();
    setOpen(false);
    toast.success('Manager video submitted.');
  }

  const start = () => { setAttempt(Date.now()); setOpen(true); };

  return (
    <section className={cn(OBSIDIAN.card, 'p-4', className)} aria-label="Manager video">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#161619] [.light_&]:border-border [.light_&]:bg-muted">
          <Video className="h-5 w-5 text-[#FF6A00]" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-semibold text-foreground">Manager video</h2>
            {saved && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
                <CheckCircle2 className="h-3 w-3" aria-hidden />
                Submitted
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {saved
              ? 'Your manager video is in. You can replace it any time.'
              : 'Managers skip rookie training. Record or upload your manager video here instead.'}
          </p>
        </div>
      </div>

      {open ? (
        <div className="mt-4 space-y-3">
          <BootcampVideoUpload
            key={attempt}
            userId={user.id}
            storagePath={`${user.id}/manager-video-${attempt}`}
            onUploadComplete={(path) => void save(path)}
            prompts={[]}
            disabled={saving || isViewingAs}
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            disabled={saving}
            className="min-h-[44px] w-full rounded-lg text-sm font-medium text-muted-foreground transition hover:text-foreground disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={start}
          disabled={isViewingAs}
          className={cn(
            'mt-4 flex min-h-[44px] w-full items-center justify-center rounded-lg px-4 text-sm font-semibold transition disabled:opacity-50',
            saved
              ? 'border border-white/[0.08] text-foreground hover:border-white/[0.16] [.light_&]:border-border'
              : 'bg-[#FF6A00] text-[#0A0A0A] hover:brightness-95',
          )}
        >
          {saved ? 'Replace video' : 'Record or upload video'}
        </button>
      )}
    </section>
  );
}
