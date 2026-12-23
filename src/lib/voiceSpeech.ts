/**
 * Helpers for Voice Call Mode. Everything here runs in the browser with the
 * built-in Web Speech API: no keys, no services.
 */

/** Turns a written reply into words that can be read aloud. */
export function stripForSpeech(text: string): string {
  const cleaned = (text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*(?:[-*+•]|\d+[.)])\s+/gm, '')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    // Stage directions (*sighs*, [dog barking], (laughs)) are dropped; emphasis (*9 AM*, *Monday*) keeps its words.
    .replace(/\*([^*\n]{1,80})\*/g, (_match, inner: string) => (/^[a-z]/.test(inner) && !/\d/.test(inner) ? ' ' : inner))
    .replace(/\[[^\]\n]{1,60}\]/g, ' ')
    .replace(/\((?:laughs?|sighs?|pauses?|chuckles?|beat|silence)[^)]{0,30}\)/gi, ' ')
    .replace(/(^|\s)_([^_\n]+)_(?=\s|$|[.,!?])/g, '$1$2')
    .replace(/[*_#~|]+/g, ' ')
    .replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '');

  return cleaned
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((line) => (/[.!?:;,]$/.test(line) ? line : `${line}.`))
    .join(' ')
    .replace(/\s+([.,!?])/g, '$1')
    .trim();
}

/** Splits speech into short pieces. Some browsers cut off one long utterance part way. */
export function splitForSpeech(text: string, max = 200): string[] {
  const parts = text.split(/([.!?]+["')\]]*\s+)/);
  const sentences: string[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const sentence = `${parts[i] ?? ''}${parts[i + 1] ?? ''}`.trim();
    if (sentence) sentences.push(sentence);
  }
  const chunks: string[] = [];
  for (const sentence of sentences) {
    const last = chunks[chunks.length - 1];
    if (last && last.length + sentence.length + 1 <= max) chunks[chunks.length - 1] = `${last} ${sentence}`;
    else chunks.push(sentence);
  }
  return chunks;
}

type VoiceLike = Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'default'> & { localService?: boolean };

const LOCAL_VOICE_BONUS = 1000;

/** Higher is better. Below zero means not an English voice. */
export function scoreVoice(voice: VoiceLike): number {
  const lang = (voice.lang || '').replace('_', '-').toLowerCase();
  if (!lang.startsWith('en')) return -1;
  const name = (voice.name || '').toLowerCase();
  let score = lang === 'en-us' ? 30 : lang === 'en-gb' || lang === 'en-au' || lang === 'en-ca' ? 12 : 6;
  if (/natural|neural/.test(name)) score += 100;
  if (/enhanced|premium/.test(name)) score += 80;
  if (/siri/.test(name)) score += 70;
  if (/^google (us|uk) english/.test(name)) score += 60;
  if (/\b(samantha|ava|allison|zoe|evan|nathan|aria|jenny|guy|karen|daniel)\b/.test(name)) score += 40;
  if (/compact|eloquence|espeak|novelty|albert|bad news|bahh|bells|boing|bubbles|cellos|zarvox|whisper|trinoids|organ|superstar|jester|wobble|good news|deranged|hysterical|ralph|fred|junior|kathy/.test(name)) score -= 25;
  if (voice.default) score += 20;
  score = Math.max(score, 0);
  // A voice that lives on the device always beats one fetched over the network: on iPhone the
  // network Siri, Enhanced and Premium voices often stay silent or start seconds late.
  return voice.localService !== false ? score + LOCAL_VOICE_BONUS : score;
}

/** The best English voice this device has: on-device first, then neural or enhanced. */
export function pickVoice<T extends VoiceLike>(voices: T[]): T | null {
  let best: T | null = null;
  let bestScore = -1;
  for (const voice of voices) {
    const score = scoreVoice(voice);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}

export function speechSynthesisAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof (window as any).SpeechSynthesisUtterance !== 'undefined';
}

export function speechRecognitionCtor(): (new () => any) | null {
  if (typeof window === 'undefined') return null;
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
}

/** iPhone and iPad, including an iPad that reports itself as a Mac. */
export function isIOS(nav: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'> | undefined = typeof navigator !== 'undefined' ? navigator : undefined): boolean {
  if (!nav) return false;
  if (/iPad|iPhone|iPod/.test(nav.userAgent || '')) return true;
  return nav.platform === 'MacIntel' && (nav.maxTouchPoints ?? 0) > 1;
}

const ABBREVIATION = /(?:\b(?:mr|mrs|ms|dr|st|vs)|\b[ap]\.m)\.\s+$/i;

/**
 * Takes the first finished sentence off the front of a reply that is still arriving, so it
 * can be spoken while the rest streams in. Returns null until a sentence is complete.
 * A price such as $189.50 is never split: a sentence ends only where a space follows.
 */
export function extractSpeakableSentence(text: string): { sentence: string; rest: string } | null {
  const boundary = /[.!?]+["')\]*_]*\s+|\n+/g;
  let match: RegExpExecArray | null;
  while ((match = boundary.exec(text || ''))) {
    const end = match.index + match[0].length;
    const head = text.slice(0, end);
    if (head.replace(/[^\p{L}\p{N}]/gu, '').length < 2) continue;
    if (ABBREVIATION.test(head)) continue;
    return { sentence: head.trim(), rest: text.slice(end) };
  }
  return null;
}

let sharedAudio: AudioContext | null = null;

/** Wakes the phone's sound output with one silent frame. Only works inside a tap. */
function unlockAudio(): void {
  if (typeof window === 'undefined') return;
  try {
    const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!Ctor) return;
    sharedAudio = sharedAudio ?? (new Ctor() as AudioContext);
    const ctx = sharedAudio;
    if (ctx.state === 'suspended') void ctx.resume()?.catch?.(() => undefined);
    const source = ctx.createBufferSource();
    source.buffer = ctx.createBuffer(1, 1, 22050);
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Sound stays optional; the words are still on screen.
  }
}

/**
 * Phones only let a page talk after a tap. Call this inside the tap that opens
 * the call so replies can be spoken later without another tap.
 */
export function primeSpeech(): void {
  unlockAudio();
  if (!speechSynthesisAvailable()) return;
  try {
    const synth = window.speechSynthesis;
    synth.resume();
    const silent = new SpeechSynthesisUtterance(' ');
    silent.volume = 0;
    synth.speak(silent);
  } catch {
    // Speaking is optional; captions still work.
  }
}
