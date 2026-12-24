import { Pin, ChevronLeft, MoreVertical } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { CHAT } from '@/components/chat/chatTheme';
import { useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';

interface ChatHeaderProps {
  channelName: string;
  subtitle?: string;
  pinnedCount: number;
  onPinnedClick?: () => void;
  memberCount?: number;
  /** Back to the conversation list. Falls back to the dashboard. */
  onBack?: () => void;
  /** Hide the back control when the room is the landing surface. */
  hideBack?: boolean;
  /** Extra controls on the right, e.g. people search. */
  rightSlot?: ReactNode;
  /** Cover photo or avatar shown beside the room name. */
  avatarSlot?: ReactNode;
  /** Tap the name to open the room's members. */
  onTitleClick?: () => void;
}

export function ChatHeader({ channelName, subtitle, pinnedCount, onPinnedClick, memberCount, onBack, hideBack, rightSlot, avatarSlot, onTitleClick }: ChatHeaderProps) {
  const navigate = useNavigate();

  return (
    <div className={cn('z-[2] flex w-full max-w-full min-w-0 flex-shrink-0 items-center gap-1 border-b px-2 py-2 pt-[max(0.5rem,env(safe-area-inset-top,0px))]', CHAT.canvas, CHAT.border)}>
      {/* Back arrow - mobile feel */}
      {!hideBack && (
        <button
          onClick={() => (onBack ? onBack() : navigate('/app'))}
          aria-label="Back"
          className={cn('flex h-11 w-9 items-center justify-center rounded-full transition-colors', CHAT.iconButton)}
        >
          <ChevronLeft className="h-[22px] w-[22px]" strokeWidth={1.75} />
        </button>
      )}

      <button
        type="button"
        onClick={onTitleClick}
        disabled={!onTitleClick}
        aria-label={onTitleClick ? `${channelName} members` : undefined}
        className={cn(
          'flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1 text-left transition-colors',
          onTitleClick && CHAT.rowHover
        )}
      >
        {avatarSlot}
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-[15px] font-semibold leading-tight tracking-tight', CHAT.text)}>{channelName}</span>
          {subtitle && (
            <span className={cn('block truncate text-[11px] leading-tight', CHAT.textMuted)}>
              {subtitle}
              {memberCount ? ` · ${memberCount} members` : ''}
            </span>
          )}
        </span>
      </button>

      {/* Everything beyond back, avatar and name sits in one overflow menu. */}
      {(pinnedCount > 0 || rightSlot) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              aria-label="More"
              className={cn('flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full transition-colors', CHAT.iconButton)}
            >
              <MoreVertical className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {pinnedCount > 0 && (
              <DropdownMenuItem onSelect={() => onPinnedClick?.()} className="min-h-11 gap-2">
                <Pin className="h-4 w-4" />
                Pinned messages ({pinnedCount})
              </DropdownMenuItem>
            )}
            {rightSlot && <div className="px-1 py-1">{rightSlot}</div>}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

    </div>
  );
}
