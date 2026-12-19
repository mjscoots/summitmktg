import { createPortal } from 'react-dom';
import { Wordmark } from './Wordmark';

/** Render outside #root so route stacking and safe-area padding cannot inset it. */
export function LoadingScreen() {
  return createPortal(
    <div className="trinity-loading-screen" role="status" aria-label="Loading">
      <div className="trinity-loading-art" aria-hidden="true">
        <Wordmark variant="mark" height={280} className="trinity-loading-mountain" />
        <Wordmark variant="heroMono" height={44} className="trinity-loading-wordmark" />
        <div className="trinity-loading-track">
          <span className="trinity-loading-streak" />
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default LoadingScreen;