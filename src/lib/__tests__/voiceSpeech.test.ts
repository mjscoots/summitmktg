import { describe, expect, it } from 'bun:test';
import { extractSpeakableSentence, isIOS, pickVoice, scoreVoice, splitForSpeech, stripForSpeech } from '@/lib/voiceSpeech';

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

describe('choosing a voice that actually plays on iPhone', () => {
  const voice = (name: string, lang: string, localService: boolean, isDefault = false) => ({ name, lang, default: isDefault, localService });
  it('never ranks a network Siri, Enhanced or Premium voice above an on-device voice', () => {
    const samantha = voice('Samantha', 'en-US', true, true);
    for (const remote of ['Siri Voice 4', 'Ava (Enhanced)', 'Zoe (Premium)', 'Microsoft Aria Online (Natural)']) {
      expect(pickVoice([voice(remote, 'en-US', false), samantha])?.name).toBe('Samantha');
      expect(scoreVoice(voice(remote, 'en-US', false))).toBeLessThan(scoreVoice(voice('Fred', 'en-GB', true)));
    }
  });
  it('prefers Samantha or the default US voice among on-device voices', () => {
    expect(pickVoice([voice('Fred', 'en-US', true), voice('Samantha', 'en-US', true), voice('Daniel', 'en-GB', true)])?.name).toBe('Samantha');
    expect(pickVoice([voice('Rishi', 'en-IN', true), voice('Tessa', 'en-US', true, true)])?.name).toBe('Tessa');
  });
  it('still uses a network voice when it is the only English one', () => {
    expect(pickVoice([voice('Siri Voice 4', 'en-US', false), voice('Thomas', 'fr-FR', true)])?.name).toBe('Siri Voice 4');
  });
  it('recognises iPhone and iPad, including an iPad that says it is a Mac', () => {
    expect(isIOS({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', platform: 'iPhone', maxTouchPoints: 5 })).toBe(true);
    expect(isIOS({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true);
    expect(isIOS({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false);
    expect(isIOS({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)', platform: 'Linux armv8l', maxTouchPoints: 5 })).toBe(false);
  });
});

describe('speaking the first sentence while the reply is still arriving', () => {
  it('waits for a finished sentence, then hands it over and keeps the rest', () => {
    expect(extractSpeakableSentence('I already have a')).toBeNull();
    expect(extractSpeakableSentence('I already have a guy.')).toBeNull();
    expect(extractSpeakableSentence('I already have a guy. What makes')).toEqual({ sentence: 'I already have a guy.', rest: 'What makes' });
    expect(extractSpeakableSentence('Who is it? I am busy. Come')).toEqual({ sentence: 'Who is it?', rest: 'I am busy. Come' });
  });
  it('never cuts a price, a time or a title in half', () => {
    expect(extractSpeakableSentence('It is $189.50 today, or')).toBeNull();
    expect(extractSpeakableSentence('It is $189.50 today. Or $299')).toEqual({ sentence: 'It is $189.50 today.', rest: 'Or $299' });
    expect(extractSpeakableSentence('Ask Mr. Joyce at 9 a.m. on Monday. Then')).toEqual({ sentence: 'Ask Mr. Joyce at 9 a.m. on Monday.', rest: 'Then' });
  });
  it('treats a new line as the end of a sentence and skips stray list numbers', () => {
    expect(extractSpeakableSentence('Not interested\nSorry')).toEqual({ sentence: 'Not interested', rest: 'Sorry' });
    expect(extractSpeakableSentence('1. Call your manager. 2. Bring')).toEqual({ sentence: '1. Call your manager.', rest: '2. Bring' });
  });
  it('gives back every word once across a whole reply', () => {
    let rest = 'Yes. The meeting is Monday at 9 AM! Bring your ID. ';
    const said: string[] = [];
    for (let next = extractSpeakableSentence(rest); next; next = extractSpeakableSentence(rest)) {
      said.push(next.sentence);
      rest = next.rest;
    }
    expect(said).toEqual(['Yes.', 'The meeting is Monday at 9 AM!', 'Bring your ID.']);
    expect(rest).toBe('');
  });
});
