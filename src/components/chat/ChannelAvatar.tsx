import { useChatAttachmentUrl } from '@/lib/chatAttachments';
import { cn } from '@/lib/utils';

function monogram(name: string) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '#';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/** The company-wide room is the only one that carries the orange accent. */
const isMainRoom = (name: string) => /\b(summit|trinity)\b/i.test(name || '');

const SIZES = {
  sm: 'h-10 w-10 text-[12px]',
  md: 'h-12 w-12 text-[13px]',
  lg: 'h-16 w-16 text-[17px]',
};

/**
 * A round photo (the room cover, or the other person in a direct message), or
 * two quiet initials when there is none. Covers live in the private chat
 * bucket and are signed at read time.
 */
export function ChannelAvatar({
  name,
  coverPath,
  avatarUrl,
  size = 'md',
  className,
  online = false,
  accent,
}: {
  name: string;
  /** Object path of the room cover, when the room has one. */
  coverPath?: string | null;
  /** Direct messages pass the other person's avatar instead. */
  avatarUrl?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
  /** Direct messages: the other person is active right now. */
  online?: boolean;
  /** Force the orange accent on or off; by default only the main room has it. */
  accent?: boolean;
}) {
  const { url } = useChatAttachmentUrl(coverPath || null);
  const src = avatarUrl || url;
  const orange = accent ?? (!avatarUrl && isMainRoom(name));

  return (
    <div className="relative flex-shrink-0">
      <div
        className={cn(
          'flex items-center justify-center overflow-hidden rounded-full border font-semibold tracking-wide',
          orange
            ? 'border-[#FF6A00]/25 bg-[#FF6A00]/15 text-[#FF6A00]'
            : 'border-white/[0.08] bg-[#18181C] text-white/80 [.light_&]:border-border [.light_&]:bg-muted [.light_&]:text-foreground/80',
          SIZES[size],
          className
        )}
      >
        {src ? (
          <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <span>{monogram(name)}</span>
        )}
      </div>
      {online && (
        <span
          aria-label="Active now"
          className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[#0A0A0A] [.light_&]:ring-background"
        />
      )}
    </div>
  );
}

export default ChannelAvatar;
