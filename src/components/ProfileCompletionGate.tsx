import { ReactNode, useRef, useState } from 'react';
import { Camera, Loader2, User } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { uploadAvatar } from '@/lib/avatarUpload';
import { profileSetupRequired } from '@/lib/profileBasics';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface ProfileCompletionGateProps {
  children: ReactNode;
}

/**
 * Everyone except the owner needs a name, a phone number and a profile photo
 * before any app page. There is no way to skip it.
 */
export function ProfileCompletionGate({ children }: ProfileCompletionGateProps) {
  const { user, profile, realRole, isViewingAs, isLoading } = useAuth();
  if (isLoading || !user || !profile) return <>{children}</>;
  if (!profileSetupRequired(profile, realRole, isViewingAs)) return <>{children}</>;
  return <ProfileSetupScreen />;
}

function ProfileSetupScreen() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile?.avatar_url || null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const ready = Boolean(fullName.trim() && phone.trim() && avatarUrl);

  async function uploadPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !user) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Pick an image file');
      return;
    }
    setUploading(true);
    try {
      setAvatarUrl(await uploadAvatar(user.id, file));
    } catch {
      toast.error('That photo did not upload. Please try again.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!user || !ready || saving || uploading) return;
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim(), phone: phone.trim(), avatar_url: avatarUrl })
      .eq('user_id', user.id);
    if (error) {
      toast.error('Your profile did not save. Please try again.');
      setSaving(false);
      return;
    }
    await refreshProfile();
    setSaving(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <form
        onSubmit={save}
        className="w-full max-w-md space-y-5 rounded-2xl border border-border bg-card p-6"
        aria-labelledby="profile-setup-title"
      >
        <div className="space-y-1.5">
          <h1 id="profile-setup-title" className="text-xl font-semibold text-foreground">Finish your profile</h1>
          <p className="text-sm text-muted-foreground">
            Summit Trinity needs your name, phone number and a photo before you can use the app.
          </p>
        </div>

        <div className="flex flex-col items-center gap-2">
          <div className="relative">
            {uploading ? (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-muted">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : avatarUrl ? (
              <img src={avatarUrl} alt="Your profile photo" width={96} height={96} className="h-24 w-24 rounded-full border border-border object-cover" />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-dashed border-border bg-muted/40">
                <User className="h-9 w-9 text-muted-foreground/50" />
              </div>
            )}
            <label className="absolute bottom-0 right-0 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-primary">
              <Camera className="h-4 w-4 text-primary-foreground" />
              <span className="sr-only">Upload a profile photo</span>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={uploadPhoto} disabled={uploading || saving} />
            </label>
          </div>
          <p className="text-xs text-muted-foreground">{avatarUrl ? 'Photo added' : 'A profile photo is required'}</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="profile-setup-name">Full name</Label>
          <Input id="profile-setup-name" autoComplete="name" autoCapitalize="words" className="min-h-11" value={fullName} onChange={e => setFullName(e.target.value)} disabled={saving} required />
        </div>

        <div className="space-y-2">
          <Label htmlFor="profile-setup-phone">Phone number</Label>
          <Input id="profile-setup-phone" type="tel" autoComplete="tel" className="min-h-11" value={phone} onChange={e => setPhone(e.target.value)} disabled={saving} required />
        </div>

        <Button type="submit" className="min-h-12 w-full" disabled={!ready || saving || uploading}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save &amp; Continue
        </Button>

        <button type="button" onClick={() => void signOut()} className="min-h-11 w-full text-sm text-muted-foreground hover:text-foreground">
          Sign out
        </button>
      </form>
    </div>
  );
}

export default ProfileCompletionGate;
