import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Wordmark } from '@/components/brand/Wordmark';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { setPageMeta } from '@/lib/pageMeta';

type Preview =
  | { status: 'ok'; role: string; vertical: string | null; team_name: string | null; region: string | null; inviter: string | null }
  | { status: 'invalid' | 'used' | 'revoked' | 'expired' | 'declined' };

/** What a link that cannot be used says. Declined is kept for old declined offers only. */
export function inviteStatusLine(status: string | null | undefined): string {
  if (status === 'used') return 'This invite has already been used.';
  if (status === 'revoked') return 'This invite was cancelled.';
  if (status === 'expired') return 'This invite has expired.';
  if (status === 'declined') return 'This offer is no longer available.';
  return 'This invite link is not valid.';
}

/** What a rejected password really means, in words a rep can act on. */
export function inviteErrorText(message: string | null | undefined): string {
  const text = (message || '').toLowerCase();
  if (text.includes('weak') || text.includes('leaked') || text.includes('easy to guess') || text.includes('pwned') || text.includes('data breach')) {
    return 'That password is on a leaked password list. Pick a different one.';
  }
  return message || 'This link did not work.';
}

const VERTICAL_LABELS: Record<string, string> = {
  pest: 'Pest control',
  fiber: 'Fiber internet',
  life: 'Life insurance',
};

const ROLE_LABELS: Record<string, string> = {
  rep: 'Rep',
  manager: 'Manager',
  'vertical lead': 'Vertical lead',
};

export async function inviteResult(data: unknown, error: { context?: unknown } | null): Promise<{ status?: string; message?: string }> {
  if (data) return data as { status?: string; message?: string };
  if (error?.context instanceof Response) {
    try {
      const body = await error.context.clone().json();
      return body && typeof body === 'object' ? body : {};
    } catch {
      // A network or non-JSON failure still uses the existing fallback.
    }
  }
  return {};
}

const InvitePage = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [accountExists, setAccountExists] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const justCreated = useRef(false);
  const [greetName, setGreetName] = useState('');
  const [inviterFirst, setInviterFirst] = useState('');



  useEffect(() => {
    setPageMeta({
      title: 'Your invite | Summit Trinity',
      description: 'You have been invited to join Trinity.',
      path: token ? `/invite/${token}` : '/invite',
    });
  }, [token]);

  useEffect(() => {
    if (isAuthenticated) {
      // A fresh account goes to the app, where the paperwork step opens first.
      if (!justCreated.current) toast('You already have an account');
      navigate('/app', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (!token) return;
    (async () => {
      const [lookup, previewResult] = await Promise.all([
        (supabase as any).rpc('invite_lookup', { p_token: token }),
        supabase.functions.invoke('redeem-invite', { body: { action: 'preview', token } }),
      ]);
      const found = (lookup?.data || null) as
        | { valid: boolean; first_name: string | null; inviter_first_name: string | null }
        | null;
      if (found?.valid) {
        setGreetName(found.first_name || '');
        setInviterFirst(found.inviter_first_name || '');
        if (found.first_name) setFirstName(found.first_name);
      }
      setPreview(previewResult.error ? { status: 'invalid' } : (previewResult.data as Preview));
      setLoading(false);
    })();
  }, [token]);


  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('First name, last name and email are required.');
      return;
    }
    if (password.length < 8) {
      setError('Use a password with at least 8 characters.');
      return;
    }
    setSubmitting(true);
    const { data, error: fnError } = await supabase.functions.invoke('redeem-invite', {
      body: {
        action: 'redeem',
        token,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        password,
      },
    });
    const result = await inviteResult(data, fnError);
    if (fnError && !result.status) {
      setSubmitting(false);
      setError('Something went wrong. Try again in a moment.');
      return;
    }
    if (result.status === 'account_exists') {
      setSubmitting(false);
      setAccountExists(true);
      return;
    }
    if (result.status !== 'ok') {
      setSubmitting(false);
      if (result.status === 'rate_limited') {
        setError('Too many attempts. Try again later.');
      } else if (result.status === 'used' || result.status === 'revoked' || result.status === 'expired' || result.status === 'declined') {
        setPreview({ status: result.status });
      } else {
        setError(inviteErrorText(result.message));
      }
      return;
    }

    // The account exists now. Sign in with the password they just chose.
    justCreated.current = true;
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setPassword('');
    if (signInError) {
      justCreated.current = false;
      setSubmitting(false);
      toast.success('Account created. Sign in with your new password.');
      navigate('/login', { replace: true });
    }
  };

  const shell = (children: React.ReactNode) => (
    <div className="gold-world relative flex min-h-screen items-center justify-center bg-background px-5 py-12">
      <div className="relative z-10 mx-auto w-full max-w-md text-center">
        <Wordmark variant="hero" height={100} className="mx-auto !h-auto w-full max-w-[280px]" />
        <div className="mt-8 text-left">{children}</div>
        <p className="mt-6 text-xs text-muted-foreground">
          <Link to="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-2 hover:text-foreground">Privacy Policy</Link>
        </p>
      </div>
    </div>
  );

  if (loading) {
    return shell(
      <p className="text-center text-sm text-muted-foreground">Loading your invite</p>,
    );
  }

  if (!preview || preview.status !== 'ok') {
    const line = inviteStatusLine(preview?.status);
    return shell(
      <div className="public-surface p-6">
        {preview?.status === 'expired' || preview?.status === 'used' ? (
          <p className="text-foreground">This invite has expired or was already used. Ask your manager to send you a new one.</p>
        ) : (
          <>
            <p className="text-foreground">{line}</p>
            <p className="mt-4 text-sm text-muted-foreground">
              {preview?.status === 'revoked' || preview?.status === 'declined'
                ? 'Ask your manager to send you a new personal invite.'
                : 'Your manager will text you a personal invite link.'}
            </p>
          </>
        )}
        <Button className="mt-4 min-h-12 w-full" onClick={() => navigate('/login')}>
          Sign in
        </Button>
      </div>,
    );
  }


  if (accountExists) {
    return shell(
      <div className="public-surface p-6">
        <p className="text-foreground">You already have an account. Sign in instead.</p>
        <Button className="mt-4 min-h-12 w-full" onClick={() => navigate('/login')}>
          Go to sign in
        </Button>
      </div>,
    );
  }

  const details = [
    preview.vertical ? VERTICAL_LABELS[preview.vertical] || preview.vertical : null,
    preview.region,
    ROLE_LABELS[preview.role] || preview.role,
  ].filter(Boolean) as string[];

  return shell(
    <form onSubmit={submit} className="public-surface p-6">
      <h1 className="text-xl font-extrabold text-foreground">
        {greetName ? `${greetName}, you are invited to Trinity` : 'You are invited to Trinity'}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">{details.join(' · ')}</p>
      {(inviterFirst || preview.inviter) && (
        <p className="mt-1 text-sm text-muted-foreground">Invited by {preview.inviter || inviterFirst}</p>
      )}


      <div className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="first">First name</Label>
            <Input id="first" value={firstName} onChange={(e) => setFirstName(e.target.value)} className="min-h-12" />
          </div>
          <div>
            <Label htmlFor="last">Last name</Label>
            <Input id="last" value={lastName} onChange={(e) => setLastName(e.target.value)} className="min-h-12" />
          </div>
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-12" />
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="min-h-12" />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              className="min-h-12 pr-12"
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}

      <Button type="submit" disabled={submitting} className="mt-5 min-h-12 w-full">
        {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Create my account
      </Button>
    </form>,
  );
};

export default InvitePage;
