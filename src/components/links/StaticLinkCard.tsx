import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, Link2, BookOpen, Users, Globe, Pencil, Trash2 } from 'lucide-react';
import { sanitizeUrl } from '@/lib/sanitizeUrl';

/**
 * The plain link card, without drag and drop. Same markup as SortableLinkCard
 * when it is not reordering, so /app/links does not have to load dnd-kit
 * until a manager turns reordering on.
 */
interface StaticLink {
  id: string;
  title: string;
  url: string;
  description: string | null;
  icon: string | null;
  target_role: string;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  link: Link2,
  book: BookOpen,
  users: Users,
  globe: Globe,
  external: ExternalLink,
};

interface StaticLinkCardProps {
  link: StaticLink;
  isAdmin: boolean;
  onEdit: (link: any) => void;
  onDelete: (id: string) => void;
}

export function StaticLinkCard({ link, isAdmin, onEdit, onDelete }: StaticLinkCardProps) {
  const IconComp = ICON_MAP[link.icon || 'link'] || Link2;
  // A tel: link must open the phone dialer, so it never gets a new browser tab.
  const isTel = link.url.trim().toLowerCase().startsWith('tel:');

  return (
    <a
      href={sanitizeUrl(link.url)}
      {...(isTel ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
      className="group block"
    >
      <Card className="p-4 h-full border-border/40 hover:border-primary/40 hover:bg-primary/5 transition-all duration-200 cursor-pointer relative overflow-hidden">
        <div className="absolute top-0 left-0 w-1 h-full bg-primary/60 rounded-l-xl" />

        <div className="flex items-start gap-3 pl-2">
          <div className="rounded-lg bg-primary/10 p-2 flex-shrink-0 group-hover:bg-primary/20 transition-colors">
            <IconComp className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                {link.title}
              </h3>
              <ExternalLink className="w-3 h-3 text-muted-foreground/40 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            {link.description && (
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{link.description}</p>
            )}
            {link.target_role !== 'all' && (
              <div className="flex items-center gap-2 mt-2">
                <Badge variant="outline" className="text-[9px] text-muted-foreground/60">
                  {link.target_role === 'rookie' ? 'Rookies only' : 'Managers only'}
                </Badge>
              </div>
            )}
          </div>
        </div>

        {isAdmin && (
          <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); onEdit(link); }}
              className="p-1 rounded bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            >
              <Pencil className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); onDelete(link.id); }}
              className="p-1 rounded bg-destructive/10 hover:bg-destructive/20 text-destructive transition-colors"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}
      </Card>
    </a>
  );
}
