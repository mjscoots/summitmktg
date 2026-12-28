import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

type Point = { x: number; y: number };

const INK = '#0B0B0D';
/** A tap or a speck is not a signature: the strokes must travel at least this far in total. */
const MIN_INK_PX = 24;

function strokeLength(stroke: Point[]): number {
  let total = 0;
  for (let i = 1; i < stroke.length; i += 1) total += Math.hypot(stroke[i].x - stroke[i - 1].x, stroke[i].y - stroke[i - 1].y);
  return total;
}

interface SignaturePadProps {
  /** null while the pad is empty, a PNG data URL once something is drawn. */
  onChange: (dataUrl: string | null) => void;
  disabled?: boolean;
  className?: string;
}

/** A finger, pen or mouse signature box. Strokes are kept as points, so a resize or rotation redraws them sharp. */
export function SignaturePad({ onChange, disabled = false, className }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Point[][]>([]);
  const activeRef = useRef<{ pointerId: number; stroke: Point[] } | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [hasInk, setHasInk] = useState(false);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const ratio = Math.max(1, window.devicePixelRatio || 1);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of strokesRef.current) {
      if (stroke.length === 1) {
        ctx.beginPath();
        ctx.arc(stroke[0].x, stroke[0].y, 1.3, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      // Curves through the midpoints, so a fast finger does not leave corners.
      for (let i = 1; i < stroke.length - 1; i += 1) {
        const midX = (stroke[i].x + stroke[i + 1].x) / 2;
        const midY = (stroke[i].y + stroke[i + 1].y) / 2;
        ctx.quadraticCurveTo(stroke[i].x, stroke[i].y, midX, midY);
      }
      const last = stroke[stroke.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
  }, []);

  // Match the canvas to its box at the screen's pixel density, again on resize and rotation.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fit = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.max(1, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(rect.width * ratio));
      const h = Math.max(1, Math.round(rect.height * ratio));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      redraw();
    };
    fit();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    observer?.observe(canvas);
    window.addEventListener('orientationchange', fit);
    return () => {
      observer?.disconnect();
      window.removeEventListener('orientationchange', fit);
    };
  }, [redraw]);

  const emit = useCallback(() => {
    const canvas = canvasRef.current;
    const inked = strokesRef.current.reduce((sum, stroke) => sum + strokeLength(stroke), 0) >= MIN_INK_PX;
    setHasInk(inked);
    onChangeRef.current(inked && canvas ? canvas.toDataURL('image/png') : null);
  }, []);

  const pointAt = (event: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled || activeRef.current || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Not every browser can capture. */ }
    const stroke = [pointAt(event)];
    activeRef.current = { pointerId: event.pointerId, stroke };
    strokesRef.current.push(stroke);
    redraw();
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const active = activeRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    event.preventDefault();
    const native = event.nativeEvent as PointerEvent;
    const samples = typeof native.getCoalescedEvents === 'function' ? native.getCoalescedEvents() : [];
    const rect = event.currentTarget.getBoundingClientRect();
    if (samples.length > 0) {
      for (const sample of samples) active.stroke.push({ x: sample.clientX - rect.left, y: sample.clientY - rect.top });
    } else {
      active.stroke.push(pointAt(event));
    }
    redraw();
  };

  const end = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const active = activeRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    activeRef.current = null;
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* Already released. */ }
    emit();
  };

  const clear = () => {
    strokesRef.current = [];
    activeRef.current = null;
    redraw();
    emit();
  };

  return (
    <div className={cn('w-full', className)}>
      <div className="relative overflow-hidden rounded-lg border border-white/15 bg-white">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Signature box"
          data-testid="signature-pad"
          className={cn('block h-44 w-full cursor-crosshair select-none sm:h-48', disabled && 'cursor-not-allowed opacity-60')}
          style={{ touchAction: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onContextMenu={(event) => event.preventDefault()}
        />
        <div aria-hidden className="pointer-events-none absolute inset-x-5 bottom-9 border-b border-dashed border-black/35" />
        <p aria-hidden className="pointer-events-none absolute inset-x-0 bottom-2.5 text-center text-[11px] font-medium text-black/50">
          Sign above with your finger or mouse
        </p>
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-xs text-white/50" aria-live="polite">{hasInk ? 'Signature captured.' : 'Your signature is required.'}</p>
        <button
          type="button"
          onClick={clear}
          disabled={disabled || !hasInk}
          className="min-h-[44px] rounded-lg border border-white/15 px-4 text-sm font-semibold text-white transition hover:bg-white/5 disabled:opacity-40"
        >
          Clear
        </button>
      </div>
    </div>
  );
}
