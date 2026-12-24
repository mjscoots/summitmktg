import { createPortal } from 'react-dom';

const BLOCK = 'animate-pulse rounded-xl border border-white/[0.06] bg-white/[0.04]';

/**
 * Full-screen waiting state: a quiet dark outline of a page (header line, then
 * three cards). Rendered outside #root so route stacking and safe-area padding
 * cannot inset it. No artwork, no wordmark, no text.
 */
export function LoadingScreen() {
  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-[#0A0A0A]"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      role="status"
      aria-label="Loading"
      data-loading-screen
    >
      <div className="mx-auto w-full max-w-2xl px-5 pt-4" aria-hidden="true">
        <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
          <div className="h-5 w-28 animate-pulse rounded-md bg-white/[0.06]" />
          <div className="h-8 w-8 animate-pulse rounded-full bg-white/[0.04]" />
        </div>
        <div className="mt-5 space-y-3">
          <div className={`${BLOCK} h-28`} />
          <div className={`${BLOCK} h-20`} />
          <div className={`${BLOCK} h-20`} />
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default LoadingScreen;
