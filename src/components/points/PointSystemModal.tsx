import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Clock, Flame, MessageSquare, BookOpen, Video, FileText, Zap, Trophy, Shield, ThumbsUp, Users, CalendarClock } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PointSystemModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SECTIONS = [
  {
    icon: Clock, color: 'text-primary', title: 'Hours',
    subtitle: '600/day cap',
    items: [
      { label: 'Per hour trained', pts: '+120' },
    ],
  },
  {
    icon: Zap, color: 'text-primary', title: 'Weekly hour bonuses',
    subtitle: 'Up to +2,000',
    items: [
      { label: '5 hours in the week', pts: '+500' },
      { label: '10 hours in the week', pts: '+1,200' },
      { label: '15 hours in the week', pts: '+2,000' },
    ],
  },
  {
    icon: BookOpen, color: 'text-primary', title: 'Lessons',
    subtitle: 'Once per lesson · 300/day cap',
    items: [
      { label: 'First 3 of the day', pts: '+60 ea' },
      { label: 'Next 3 of the day', pts: '+30 ea' },
      { label: 'After that', pts: '+10 ea' },
    ],
  },
  {
    icon: FileText, color: 'text-primary', title: 'Quiz bonus',
    subtitle: 'Once per lesson',
    items: [
      { label: 'Score 80%+', pts: '+20' },
      { label: 'Score 90%+', pts: '+40' },
      { label: 'Score 100%', pts: '+75' },
    ],
  },
  {
    icon: Video, color: 'text-primary', title: 'Videos',
    subtitle: '200/day cap',
    items: [
      { label: 'Each unique video finished', pts: '+40' },
    ],
  },
  {
    icon: Flame, color: 'text-primary', title: 'Daily login',
    subtitle: 'Plus streak milestones',
    items: [
      { label: 'Each day you open the app', pts: '+10' },
      { label: '3 day streak', pts: '+50' },
      { label: '7 day streak', pts: '+150' },
      { label: '14 day streak', pts: '+300' },
      { label: '21 day streak', pts: '+500' },
      { label: '30 day streak', pts: '+1,000' },
      { label: '60 day streak', pts: '+2,000' },
      { label: '90 day streak', pts: '+3,000' },
    ],
  },
  {
    icon: MessageSquare, color: 'text-primary', title: 'Chat',
    subtitle: '400/day cap',
    items: [
      { label: 'Per message (10+ characters)', pts: '+15' },
    ],
  },
  {
    icon: ThumbsUp, color: 'text-primary', title: 'Reactions',
    subtitle: 'Once per message',
    items: [
      { label: 'Your message gets a reaction', pts: '+10' },
      { label: 'You react to a message', pts: '+2' },
    ],
  },
  {
    icon: Users, color: 'text-primary', title: '1:1',
    subtitle: 'Once per week',
    items: [
      { label: 'Weekly 1:1 logged by your manager', pts: '+50' },
    ],
  },
  {
    icon: Shield, color: 'text-primary', title: 'Pitch approval',
    items: [
      { label: 'Each approved pitch', pts: '+25' },
    ],
  },
];

export function PointSystemModal({ open, onOpenChange }: PointSystemModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-primary" />
            Points Guide
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-2.5 pt-1">
          <div className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2.5">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-foreground">Points start Jan 1, 2027 (AZ time)</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">This Week resets Monday 12:00 AM AZ.</p>
            </div>
          </div>

          {SECTIONS.map(({ icon: Icon, color, title, subtitle, items }) => (
            <div key={title} className="overflow-hidden rounded-lg border border-border/40">
              <div className="flex items-center gap-2 bg-muted/30 px-3 py-2">
                <Icon className={cn('w-3.5 h-3.5 shrink-0', color)} />
                <span className="text-xs font-bold text-foreground">{title}</span>
                {subtitle && (
                  <span className="text-[10px] text-muted-foreground ml-auto">{subtitle}</span>
                )}
              </div>
              <div className="px-3 py-1.5 space-y-0.5">
                {items.map((item, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 py-0.5">
                    <span className="text-[11px] text-muted-foreground">{item.label}</span>
                    <span className="text-[11px] font-bold tabular-nums shrink-0 text-foreground">{item.pts}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
