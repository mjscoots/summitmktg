import { Link } from 'react-router-dom';
import { ExternalLink, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { useAsync } from './useAsync';

function safeLink(raw: string): string | null {
  try {
    const url = new URL(raw, window.location.origin);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export default function PortalResources() {
  const { role, user } = useAuth();
  const { data, isLoading } = useAsync(async () => {
    const { data: links, error } = await supabase.from('managed_links')
      .select('id, title, url, description, category, target_role')
      .eq('link_scope', 'shared').eq('is_active', true).order('display_order');
    if (error) throw error;
    return links ?? [];
  }, [user?.id]);
  const manager = ['manager', 'president', 'admin', 'owner'].includes(role);
  const staff = role === 'admin' || role === 'owner';
  const links = (data ?? []).filter(link => safeLink(link.url) && (staff || (link.target_role === 'manager' ? manager : link.target_role === 'rookie' ? !manager : true)));
  const categories = Array.from(new Set(links.map(link => link.category?.trim() || 'Links')));

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Resources</h1>
      {isLoading ? <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading resources" /> : links.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-5">
          <Button asChild variant="outline"><Link to="/portal/training/library">Training materials library</Link></Button>
        </div>
      ) : categories.map(category => (
        <section key={category} className="space-y-3">
          <h2 className="font-semibold">{category}</h2>
          <ul className="divide-y divide-border border-y border-border">
            {links.filter(link => (link.category?.trim() || 'Links') === category).map(link => (
              <li key={link.id} className="py-3">
                <a href={safeLink(link.url) ?? undefined} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {link.title}<ExternalLink className="h-4 w-4 shrink-0" />
                </a>
                {link.description && <p className="text-sm text-muted-foreground">{link.description}</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
