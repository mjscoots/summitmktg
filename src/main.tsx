import { createRoot } from "react-dom/client";
import App from "./App.tsx";
// Pass 181: one family, Archivo, loads from Google Fonts in index.html with
// display swap and a system fallback. No self-hosted faces remain.
import "./index.css";
import "./styles/theme-orange.css";
import "./styles/theme-dark-orange.css";
import { registerServiceWorker } from "./lib/registerSW";
import { rememberCodeFromUrl } from "./lib/source";
import './lib/installPrompt';

// Pass 224 - a referral code is remembered before the first render, so it
// survives the cover, a scroll, a refresh and the whole application flow.
rememberCodeFromUrl();

const themeColorTags = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
if (themeColorTags.length === 0) {
  const themeColorTag = document.createElement('meta');
  themeColorTag.setAttribute('name', 'theme-color');
  themeColorTag.setAttribute('content', '#15151e');
  document.head.appendChild(themeColorTag);
} else {
  themeColorTags.forEach((themeColorTag) => {
    themeColorTag.setAttribute('content', '#15151e');
    themeColorTag.removeAttribute('media');
  });
}

createRoot(document.getElementById("root")!).render(<App />);

registerServiceWorker();
