import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useContext } from 'react';
import { AppBackContext } from '@/contexts/AppBackContext';

interface PageBackButtonProps {
  /** Label to show next to the arrow. Defaults to "Back" */
  label?: string;
  /** Explicit parent route for this page. */
  to?: string;
  className?: string;
}

export function PageBackButton({ label = 'Back', to, className }: PageBackButtonProps) {
  const navigate = useNavigate();
  const shellOwnsBack = useContext(AppBackContext);
  if (shellOwnsBack) return null;

  // Back means the page the person came from; the parent route is only for a cold open.
  const handleClick = () => {
    const idx = window.history.state?.idx;
    if (typeof idx === 'number' && idx > 0) navigate(-1);
    else navigate(to || '/app');
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleClick}
      className={`-ml-2 mb-4 min-h-11 gap-1.5 text-muted-foreground hover:text-foreground ${className || ''}`}
    >
      <ChevronLeft className="h-4 w-4" />
      {label}
    </Button>
  );
}
