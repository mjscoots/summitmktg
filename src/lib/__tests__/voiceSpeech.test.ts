import { describe, expect, it } from 'bun:test';
import { pickVoice, scoreVoice, splitForSpeech, stripForSpeech } from '@/lib/voiceSpeech';

describe('what gets read aloud on a voice call', () => {
  it('drops markdown, lists, emojis and stage directions and keeps the words', () => {
    expect(stripForSpeech('**Yes.** The meeting is *Monday* at *9 AM*.')).toBe('Yes. The meeting is Monday at 9 AM.');
    expect(stripForSpeech('## Next steps\n- Call your manager\n- Bring your ID 🎉')).toBe('Next steps. Call your manager. Bring your ID.');
    expect(stripForSpeech('*sighs* I already have a guy. [dog barking] (laughs) Sorry.')).toBe('I already have a guy. Sorry.');
    expect(stripForSpeech('See [the Team tab](https://example.com/team) for `phone` numbers.')).toBe('See the Team tab for phone numbers.');
  });
  it('keeps prices and times intact', () => {
    expect(stripForSpeech('It is $189.50 today, or $299 after 5:30 PM.')).toBe('It is $189.50 today, or $299 after 5:30 PM.');
  });
  it('returns nothing for an empty reply so the fallback line is used', () => {
    expect(stripForSpeech('')).toBe('');
    expect(stripForSpeech('*shrugs*')).toBe('');
  });
  it('speaks in short pieces without cutting a price in half', () => {
    const long = `${'This is a sentence about your day. '.repeat(8)}It costs $189.50 today.`;
    const chunks = splitForSpeech(long);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 200)).toBe(true);
    expect(chunks.join(' ')).toBe(long);
    expect(chunks[chunks.length - 1]).toContain('$189.50');
    expect(splitForSpeech('')).toEqual([]);
  });
});

describe('choosing the voice', () => {
  const voice = (name: string, lang: string, isDefault = false) => ({ name, lang, default: isDefault });
  it('prefers a neural or enhanced English voice over the plain default', () => {
    const voices = [
      voice('Microsoft David - English (United States)', 'en-US', true),
      voice('Microsoft Aria Online (Natural) - English (United States)', 'en-US'),
      voice('Google español', 'es-ES'),
    ];
    expect(pickVoice(voices)?.name).toContain('Natural');
    expect(pickVoice([voice('Samantha', 'en-US'), voice('Samantha (Enhanced)', 'en-US')])?.name).toBe('Samantha (Enhanced)');
  });
  it('never picks a non-English voice, and copes with no voices at all', () => {
    expect(scoreVoice(voice('Google español', 'es-ES', true))).toBe(-1);
    expect(pickVoice([voice('Google español', 'es-ES', true), voice('Fred', 'en_US')])?.name).toBe('Fred');
    expect(pickVoice([])).toBeNull();
    expect(pickVoice([voice('Thomas', 'fr-FR')])).toBeNull();
  });
});
