import { describe, expect, it, mock } from 'bun:test';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PITCH_CHAPTERS, buildPitchChapters, chapterLocked } from '@/lib/pitchChapters';

const SCRIPTS: Record<string, string> = {
  intro: 'Intro script',
  'fresh-service': 'SECRET LOCKED SCRIPT',
  'fresh-thesis': '(If "not yet" or "I do it myself")\nPerfect, that\'s exactly why I\'m here.',
  'switch-thesis': '(If "yeah, we have someone")\nI know for most the neighbors they were using Terminix or Orkin, who did you guys end up with? (Company)\nOh you\'ll love that I stopped by!',
};
const MAP_KEYS = PITCH_CHAPTERS.flatMap((chapter) => chapter.keys);
const steps = MAP_KEYS.map((key) => ({ id: key, step_key: key, title: `${key} lesson`, script_md: SCRIPTS[key] ?? `${key} script` }));
const plain = (html: string) => html.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
const mapSection = (html: string, number: number) => html.match(new RegExp(`<section[^>]*data-map-section="${number}"[\\s\\S]*?</section>`))?.[0] ?? '';
const mapStep = (html: string, key: string) => html.match(new RegExp(`<div[^>]*data-map-step="${key}"[\\s\\S]*?</div>`))?.[0] ?? '';
let checks = new Map<number, { score: number }>();
let complete = false;
let checksLoading = false;
let role = 'rookie';
let experience = 'rookie';
let lastOpenArgument: boolean | undefined;
/** The real role when someone is viewing as another role; null means it is the same as the role. */
let realRoleOverride: string | null = null;
// Rookie view is kept in the browser session only. Tests get a session of their own.
const session = new Map<string, string>();
(globalThis as { sessionStorage?: unknown }).sessionStorage = {
  getItem: (key: string) => session.get(key) ?? null,
  setItem: (key: string, value: string) => { session.set(key, value); },
  removeItem: (key: string) => { session.delete(key); },
};
const ROOKIE_VIEW_KEY = 'trinity_pitch_rookie_view';
const rookieView = (on: boolean) => { if (on) session.set(ROOKIE_VIEW_KEY, '1'); else session.delete(ROOKIE_VIEW_KEY); };
/** The four kinds of people the owner rule names. Only the first one has to pass. */
const ROOKIE = { roleValue: 'rookie', experienceValue: 'rookie' };
const NON_FIRST_YEARS = [
  { roleValue: 'rookie', experienceValue: 'veteran' },
  { roleValue: 'manager', experienceValue: 'rookie' },
  { roleValue: 'owner', experienceValue: 'rookie' },
];
const signInAs = ({ roleValue, experienceValue }: { roleValue: string; experienceValue: string }) => { role = roleValue; experience = experienceValue; };
const { isFirstYearRep, canSeeManagerTraining, MANAGER_TRAINING_AUDIENCE } = await import('@/lib/trainingAccess');
mock.module('@/components/layout/AppLayout', () => ({ AppLayout: ({ children }: { children: ReactNode }) => children }));
mock.module('@/components/training/ChapterVideoCheck', () => ({
  ChapterVideoCheck: ({ ready, optional, waitNote }: { ready: boolean; optional?: boolean; waitNote?: string }) => createElement('li', null, 'Chapter video check', ready ? 'Video check ready' : optional ? waitNote : 'Unlock this chapter to start the video check.', optional ? ' [optional]' : ''),
}));
let manualProgress: { next: { title: string; route: string } | null; completedCount: number; totalCount: number } = { next: null, completedCount: 0, totalCount: 0 };
mock.module('@/hooks/useNextManualChapter', () => ({ useNextManualChapter: () => manualProgress.next, useManualProgress: () => manualProgress }));
mock.module('@/hooks/useAuth', () => ({ useAuth: () => ({ role, realRole: realRoleOverride ?? role, profile: { experience }, user: { id: 'test-user' }, isLoading: false }) }));
mock.module('@/integrations/supabase/client', () => ({ supabase: { from: () => { throw new Error('Tests must never access data'); } } }));
mock.module('@/hooks/usePitchTrack', () => ({
  // The same rule the real hook uses: everyone who is not a first-year rep has training open.
  usePitchTrack: () => ({ steps, chapters: buildPitchChapters(steps), latestByChapter: checks, progress: new Map(), complete, bypass: !isFirstYearRep(role, experience), firstYear: isFirstYearRep(role, experience), isLoading: false, stepsLoading: false, checksLoading, hasStarted: false, nextStep: steps[0], refreshChecks: async () => {} }),
  pitchStepUnlocked: (step: typeof steps[number], allSteps: typeof steps, latest: typeof checks, open: boolean) => {
    lastOpenArgument = open;
    const chapters = buildPitchChapters(allSteps);
    const index = chapters.findIndex((chapter) => chapter.steps.some((part) => part.id === step.id));
    return open || (index >= 0 && !chapterLocked(chapters, index, latest));
  },
}));
const { default: PitchTrackPage } = await import('../PitchTrackPage');
const { default: PitchStepPage } = await import('../PitchStepPage');
const { default: TrainingPage } = await import('../TrainingPage');
const { canUsePitchRookieView } = await import('@/hooks/usePitchRookieView');
const { PitchForkPanel } = await import('@/components/training/PitchForkModal');
const { canRecordVideoCheck } = await import('@/components/training/PitchRoadmap');
const { PitchVideoLibraryGate, PitchVideoPlayerGate, ManagerTrainingGate } = await import('@/components/training/TrainingGates');
function render(component: ReactNode, path = '/test', route = '/test') {
  return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] }, createElement(Routes, null, createElement(Route, { path: route, element: component }))));
}
const mapOf = (page: string) => page.slice(page.indexOf('aria-label="Pitch map"'));
describe('Learn locks with mocked data only', () => {
  it('a first-year rep is anyone who is not a manager, president, admin or owner and not marked veteran', () => {
    expect(isFirstYearRep('rookie', 'rookie')).toBe(true);
    for (const value of ['recruiter', 'spectator', '', null, undefined]) expect(isFirstYearRep(value, 'rookie')).toBe(true);
    expect(isFirstYearRep('rookie', 'veteran')).toBe(false);
    for (const value of ['manager', 'president', 'admin', 'owner']) {
      expect(isFirstYearRep(value, 'rookie')).toBe(false);
      expect(isFirstYearRep(value, 'veteran')).toBe(false);
    }
  });
  it('the page is one map: no chapter list, no Roadmap chapter, every lesson once in order, Backyard naming', () => {
    checks = new Map(); signInAs(NON_FIRST_YEARS[2]);
    const html = plain(render(createElement(PitchTrackPage)));
    expect(html).not.toContain('aria-label="Chapter');
    expect(html).not.toContain('The Roadmap');
    expect(html).not.toContain('Interactive Map');
    expect(html).not.toMatch(/no loop/i);
    expect(html).not.toMatch(/\d parts?\b/);
    expect([...html.matchAll(/data-map-step="([^"]+)"/g)].map((match) => match[1])).toEqual(MAP_KEYS);
    expect([...html.matchAll(/data-map-section="(\d)"/g)].map((match) => match[1])).toEqual(['1', '3', '4', '5', '6', '7']);
    expect(mapSection(html, 1)).toContain('"Do you guys have someone, or not yet?"');
    expect(mapSection(html, 1)).toContain('Chapter video check');
    expect(mapSection(html, 3)).toContain('Start here');
    expect(mapSection(html, 4)).not.toContain('Start here');
    expect(html).toContain('grid-cols-2 gap-2 sm:gap-3');
    expect(mapSection(html, 5)).toContain('Yes → Sale');
    expect(mapSection(html, 5)).toContain('No → Backyard');
    const backyard = mapSection(html, 6);
    expect(backyard).toContain('aria-label="Backyard"');
    expect(backyard.indexOf('Yes → Sale')).toBeGreaterThan(backyard.indexOf('data-map-step="yes-address-close"'));
    expect(backyard.indexOf('Yes → Sale')).toBeLessThan(backyard.indexOf('data-map-step="acknowledge"'));
    expect(backyard.indexOf('Returns to Close')).toBeGreaterThan(backyard.indexOf('data-map-step="reclose"'));
    for (const number of [3, 4, 5, 6, 7]) expect(mapSection(html, number)).toContain('Video check');
  });
  it('while a first-year rep\'s video checks are still loading the map is drawn but no section, step, check or fork is open', () => {
    checks = new Map(); signInAs(ROOKIE); checksLoading = true;
    const page = plain(render(createElement(PitchTrackPage)));
    const html = mapOf(page);
    expect([...html.matchAll(/data-map-step="([^"]+)"/g)].map((match) => match[1])).toEqual(MAP_KEYS);
    for (const number of [1, 3, 4, 5, 6, 7]) {
      const section = mapSection(html, number);
      expect(section).toContain('data-state="pending"');
      expect(section).toContain('opacity-50');
      expect(section).not.toContain('<a');
      expect(section).not.toContain('<button');
      expect(section).not.toContain('data-state="open"');
      expect(section).not.toContain('data-state="current"');
      expect(section).not.toContain('data-state="passed"');
    }
    expect(mapSection(html, 1)).not.toContain('Video check ready');
    expect(html).toMatch(/data-map-fork="true" data-state="pending"><div aria-disabled="true"/);
    expect(html).not.toContain('href="/app/training/pitch/');
    expect(page).not.toContain('sections passed');
    expect(page).not.toContain('>Continue<');
    checksLoading = false;
  });
  it('a rookie sees the full lock chain: only Intro is open, every later section is padlocked behind its video check', () => {
    checks = new Map(); signInAs(ROOKIE);
    const page = plain(render(createElement(PitchTrackPage)));
    expect(page).toContain('Pass each video check to unlock the next section.');
    expect(page).not.toContain('View all');
    expect(page).not.toContain('Rookie view');
    const html = mapOf(page);
    expect(mapSection(html, 1)).toContain('href="/app/training/pitch/intro"');
    expect(mapSection(html, 1)).toContain('data-state="current"');
    expect(mapSection(html, 1)).toContain('Video check ready');
    expect(mapSection(html, 1)).not.toContain('[optional]');
    expect(html).toMatch(/data-map-fork="true" data-state="locked"><div aria-disabled="true"/);
    for (const number of [3, 4, 5, 6, 7]) {
      const section = mapSection(html, number);
      expect(section).toContain('data-state="locked"');
      expect(section).toContain('aria-disabled="true"');
      expect(section).toContain('opacity-50');
      expect(section).toContain('lucide-lock');
      expect(section).not.toContain('<a');
      expect(section).not.toContain('<button');
    }
    expect(mapSection(html, 3)).toContain('Thesis statement');
    expect(mapSection(html, 6)).toContain('Justified price drop');
    expect([...html.matchAll(/href="\/app\/training\/pitch\/([^"]+)"/g)].map((match) => match[1])).toEqual(['intro']);
    expect(mapSection(html, 3)).toContain('Complete Intro to unlock');
  });
  it('for a rookie, passing a video check at 75 opens exactly the next section and the fork, and 74 opens nothing', () => {
    checks = new Map([[1, { score: 75 }]]); signInAs(ROOKIE);
    const html = plain(render(createElement(PitchTrackPage)));
    expect(mapSection(html, 1)).toContain('data-state="passed"');
    expect(mapSection(html, 1)).toContain('lucide-check');
    expect(html).toMatch(/data-map-fork="true" data-state="open"><button/);
    expect(mapSection(html, 3)).toContain('data-state="current"');
    expect(mapSection(html, 3)).toContain('href="/app/training/pitch/fresh-thesis"');
    expect(mapSection(html, 3)).toContain('<button');
    expect(mapSection(html, 4)).toContain('data-state="locked"');
    expect(mapSection(html, 4)).not.toContain('<a');
    checks = new Map([[1, { score: 75 }], [3, { score: 74 }]]);
    expect(mapSection(plain(render(createElement(PitchTrackPage))), 4)).toContain('data-state="locked"');
    checks = new Map([[1, { score: 74 }]]);
    expect(mapSection(plain(render(createElement(PitchTrackPage))), 3)).toContain('data-state="locked"');
  });
  it('a veteran, a manager and the owner see everything open with nothing passed: no padlocks, no unlock lines, no View all switch', () => {
    checks = new Map();
    for (const person of NON_FIRST_YEARS) {
      signInAs(person);
      const page = plain(render(createElement(PitchTrackPage)));
      expect(page).toContain('Every section is open. Video checks are optional practice.');
      expect(page).not.toContain('View all');
      expect(page).not.toContain('Rookie view is on');
      expect(page).not.toContain('Pass each video check to unlock');
      const html = mapOf(page);
      expect([...html.matchAll(/href="\/app\/training\/pitch\/([^"]+)"/g)].map((match) => match[1])).toEqual(MAP_KEYS);
      expect(html).not.toContain('aria-disabled="true"');
      for (const key of MAP_KEYS) {
        const step = mapStep(html, key);
        expect(step).toContain('<a');
        expect(step).toContain('opacity-50');
        expect(step).toContain('grayscale');
      }
      for (const number of [1, 3, 4, 5, 6, 7]) {
        const section = mapSection(html, number);
        expect(section).toContain('opacity-50');
        expect(section).toContain('grayscale');
      }
      expect(html).not.toContain('lucide-lock');
      expect(html).not.toMatch(/to unlock/i);
      expect(html).not.toContain('data-state="passed"');
      expect(html).not.toContain('data-state="locked"');
      expect(html).toMatch(/data-map-fork="true" data-state="open"><button/);
      // Every section's video check is a working button, and it is practice only.
      for (const number of [3, 4, 5, 6, 7]) expect(mapSection(html, number)).toMatch(/data-map-check="\d"><button/);
      expect(mapSection(html, 1)).toContain('Video check ready [optional]');
    }
  });
  it('a passed section is full color while unpassed sections stay muted and open for non-first-years', () => {
    checks = new Map([[1, { score: 75 }]]);
    for (const person of NON_FIRST_YEARS) {
      signInAs(person);
      const html = mapOf(plain(render(createElement(PitchTrackPage))));
      const passed = mapSection(html, 1);
      expect(passed).toContain('data-state="passed"');
      expect(passed).toContain('lucide-check');
      expect(passed).not.toContain('opacity-50');
      expect(passed).not.toContain('grayscale');
      const current = mapSection(html, 3);
      expect(current).toContain('data-state="current"');
      expect(current).toContain('opacity-50');
      expect(current).toContain('grayscale');
      expect(current).toContain('<a');
      expect(current).not.toContain('aria-disabled="true"');
      expect(current).not.toContain('lucide-lock');
    }
  });
  it('the Rookie view switch is for managers and up on their real role only: never a rookie, never a returning rep who is not a manager', () => {
    for (const leader of ['manager', 'president', 'admin', 'owner']) expect(canUsePitchRookieView(leader, leader, 'rookie')).toBe(true);
    expect(canUsePitchRookieView('rookie', 'rookie', 'rookie')).toBe(false);
    expect(canUsePitchRookieView('rookie', 'rookie', 'veteran')).toBe(false);
    for (const value of ['recruiter', 'spectator', '', null, undefined]) expect(canUsePitchRookieView(value, value, 'veteran')).toBe(false);
    // A manager already viewing as a first-year rep is locked by that view; the switch has nothing to add.
    expect(canUsePitchRookieView('owner', 'rookie', 'rookie')).toBe(false);
    checks = new Map(); rookieView(false);
    const switchOn = (page: string) => /role="switch"[^>]*aria-label="Rookie view"|aria-label="Rookie view"[^>]*role="switch"/.test(page);
    for (const person of [NON_FIRST_YEARS[1], NON_FIRST_YEARS[2]]) {
      signInAs(person);
      const page = plain(render(createElement(PitchTrackPage)));
      expect(switchOn(page)).toBe(true);
      expect(page).toMatch(/aria-checked="false"/);
    }
    // Even with the session flag left on, a rookie and a returning rep get no switch and no change.
    rookieView(true);
    signInAs(ROOKIE);
    let page = plain(render(createElement(PitchTrackPage)));
    expect(page).not.toContain('Rookie view');
    expect(page).toContain('Pass each video check to unlock the next section.');
    signInAs(NON_FIRST_YEARS[0]);
    page = plain(render(createElement(PitchTrackPage)));
    expect(page).not.toContain('Rookie view');
    expect(page).toContain('Every section is open. Video checks are optional practice.');
    expect(mapOf(page)).not.toContain('lucide-lock');
    expect([...mapOf(page).matchAll(/href="\/app\/training\/pitch\/([^"]+)"/g)].map((match) => match[1])).toEqual(MAP_KEYS);
    expect(plain(render(createElement(PitchStepPage), '/pitch/fresh-service', '/pitch/:stepKey'))).toContain('SECRET LOCKED SCRIPT');
    rookieView(false);
  });
  it('Rookie view ON gives a manager and the owner exactly the map a rookie with the same progress sees, and OFF restores full access', () => {
    const strip = (page: string) => mapOf(page);
    for (const progress of [new Map<number, { score: number }>(), new Map([[1, { score: 75 }]]), new Map([[1, { score: 75 }], [3, { score: 74 }]]), new Map([[1, { score: 80 }], [3, { score: 90 }], [4, { score: 75 }]])]) {
      for (const loading of [false, true]) {
        checks = progress; checksLoading = loading;
        rookieView(false); signInAs(ROOKIE);
        const rookiePage = plain(render(createElement(PitchTrackPage)));
        for (const person of [NON_FIRST_YEARS[1], NON_FIRST_YEARS[2]]) {
          signInAs(person); rookieView(true);
          const page = plain(render(createElement(PitchTrackPage)));
          expect(page).toContain('Rookie view is on. This is what a first-year rep sees.');
          expect(page).toMatch(/aria-checked="true"/);
          expect(page).toContain('Pass each video check to unlock the next section.');
          expect(page).not.toContain('Every section is open');
          // The whole map, with its locks, lock reasons, fork, pending state and video checks, is the rookie's map.
          expect(strip(page)).toBe(strip(rookiePage));
          rookieView(false);
          const open = plain(render(createElement(PitchTrackPage)));
          expect(open).not.toContain('Rookie view is on');
          expect(open).toContain('Every section is open. Video checks are optional practice.');
          expect(mapOf(open)).not.toContain('lucide-lock');
          expect(mapOf(open)).not.toMatch(/to unlock/i);
          expect([...mapOf(open).matchAll(/href="\/app\/training\/pitch\/([^"]+)"/g)].map((match) => match[1])).toEqual(MAP_KEYS);
        }
      }
    }
    checksLoading = false;
    // Spot checks on the rookie map itself, so the comparison above cannot pass on two open maps.
    checks = new Map(); signInAs(NON_FIRST_YEARS[2]); rookieView(true);
    const html = mapOf(plain(render(createElement(PitchTrackPage))));
    expect(mapSection(html, 3)).toContain('Complete Intro to unlock');
    expect(mapSection(html, 5)).toContain('Complete Switchover to unlock');
    expect(html).toMatch(/data-map-fork="true" data-state="locked"><div aria-disabled="true"/);
    expect([...html.matchAll(/href="\/app\/training\/pitch\/([^"]+)"/g)].map((match) => match[1])).toEqual(['intro']);
    expect(mapSection(html, 1)).toContain('Video check ready');
    expect(mapSection(html, 1)).not.toContain('[optional]');
    for (const number of [3, 4, 5, 6, 7]) expect(mapSection(html, number)).toMatch(/data-map-check="\d"><div aria-disabled="true"/);
    rookieView(false);
  });
  it('Rookie view ON locks lesson pages and direct links for a manager and the owner as for a rookie, and OFF opens them again', () => {
    const lesson = () => plain(render(createElement(PitchStepPage), '/pitch/fresh-service', '/pitch/:stepKey'));
    const note = /<p[^>]*>Rookie view is on\.[^<]*<\/p>/;
    for (const progress of [new Map<number, { score: number }>(), new Map([[1, { score: 74 }]]), new Map([[1, { score: 75 }]])]) {
      checks = progress;
      rookieView(false); signInAs(ROOKIE);
      const rookieLesson = lesson();
      for (const person of [NON_FIRST_YEARS[1], NON_FIRST_YEARS[2]]) {
        signInAs(person); rookieView(true);
        const html = lesson();
        expect(lastOpenArgument).toBe(false);
        expect(html).toMatch(note);
        // Apart from the note, the page is the rookie's page: lock line, mini-map, Back and Next.
        expect(html.replace(note, '')).toBe(rookieLesson);
        rookieView(false);
        const open = lesson();
        expect(lastOpenArgument).toBe(true);
        expect(open).toContain('SECRET LOCKED SCRIPT');
        expect(open).not.toContain('Rookie view');
        expect(open).not.toContain('to unlock');
      }
    }
    checks = new Map(); signInAs(NON_FIRST_YEARS[1]); rookieView(true);
    const locked = lesson();
    expect(locked).toContain('Complete Intro to unlock');
    expect(locked).toContain('lucide-lock');
    expect(locked).toContain('aria-label="Open the pitch map"');
    expect(locked).not.toContain('SECRET LOCKED SCRIPT');
    rookieView(false);
  });
  it('Rookie view changes Learn Your Pitch only: the Sales Manual and Videos stay open for the manager', () => {
    complete = false; checks = new Map(); rookieView(true);
    for (const person of [NON_FIRST_YEARS[1], NON_FIRST_YEARS[2]]) {
      signInAs(person);
      const html = render(createElement(TrainingPage));
      expect(html).toContain('href="/app/training/summer-sales-manual"');
      expect(html).toContain('href="/app/training/videos"');
      for (const Gate of [PitchVideoLibraryGate, PitchVideoPlayerGate]) expect(render(createElement(Gate, null, 'PRIVATE VIDEO CONTENT'))).toContain('PRIVATE VIDEO CONTENT');
    }
    rookieView(false);
  });
  it('video checks never block: a leader can record any section, a returning rep records them in order, a rookie only an unlocked section', () => {
    for (const leader of ['manager', 'president', 'admin', 'owner']) expect(canRecordVideoCheck(true, true, leader)).toBe(true);
    expect(canRecordVideoCheck(true, true, 'rookie')).toBe(false);
    expect(canRecordVideoCheck(false, true, 'rookie')).toBe(true);
    expect(canRecordVideoCheck(true, false, 'rookie')).toBe(false);
    expect(canRecordVideoCheck(false, false, 'rookie')).toBe(true);
  });
  it('lessons are open for a veteran, a manager and the owner even before their video checks have loaded', () => {
    checks = new Map(); checksLoading = true;
    for (const person of NON_FIRST_YEARS) {
      signInAs(person);
      const html = mapOf(plain(render(createElement(PitchTrackPage))));
      expect([...html.matchAll(/href="\/app\/training\/pitch\/([^"]+)"/g)].map((match) => match[1])).toEqual(MAP_KEYS);
      expect(html).not.toContain('lucide-lock');
      expect(html).not.toContain('data-state="pending"');
      expect(html).toMatch(/data-map-fork="true" data-state="open"><button/);
      // The recorder waits for the checks, without a padlock.
      expect(mapSection(html, 1)).toContain('Checking your progress [optional]');
      for (const number of [3, 4, 5, 6, 7]) expect(mapSection(html, number)).toMatch(/data-map-check="\d"><div aria-disabled="true"/);
    }
    checksLoading = false;
  });
  it('the fork screen shows the question, both answers with the lesson lines, and where both paths end', () => {
    const html = plain(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(PitchForkPanel, { steps }))));
    expect(html).toContain('"Do you guys have someone, or not yet?"');
    expect(html).toContain('"Not yet" or "I do it myself"');
    expect(html).toContain("Perfect, that's exactly why I'm here.");
    expect(html).toContain('"Yeah, we have someone"');
    expect(html).toContain('I know for most the neighbors they were using Terminix or Orkin, who did you guys end up with?');
    expect(html).not.toContain('(Company)');
    expect(html).not.toContain("Oh you'll love");
    expect(html).toContain('Both paths end at the same price sheet.');
    expect(html).toContain('We start with Not yet.');
    expect(html).toContain('href="/app/training/pitch/fresh-thesis"');
    expect(html).not.toMatch(/video check/i);
    const fallback = plain(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(PitchForkPanel, { steps: [] }))));
    expect(fallback).toContain("Perfect, that's exactly why I'm here.");
    expect(fallback).toContain('I know for most the neighbors they were using Terminix or Orkin, who did you guys end up with?');
  });
  it('each lesson opens with the mini-map: six sections, the split, passed ones checked, the current one marked, linking to the map', () => {
    checks = new Map([[1, { score: 90 }]]); signInAs(ROOKIE);
    const html = render(createElement(PitchStepPage), '/pitch/fresh-service', '/pitch/:stepKey');
    const strip = html.match(/<a[^>]*aria-label="Open the pitch map"[\s\S]*?<\/a>/)?.[0] ?? '';
    expect(strip).toContain('href="/app/training/pitch"');
    expect([...strip.matchAll(/data-mini-section="(\d)"/g)].map((match) => match[1])).toEqual(['1', '3', '4', '5', '6', '7']);
    expect(strip).toMatch(/data-mini-section="1" data-passed="true"/);
    expect(strip).toMatch(/data-mini-section="3" data-current="true"/);
    expect([...strip.matchAll(/data-current="true"/g)]).toHaveLength(1);
    expect([...strip.matchAll(/data-passed="true"/g)]).toHaveLength(1);
  });
  it('a direct link to a locked lesson is refused for a rookie and opens for a veteran, a manager and the owner', () => {
    checks = new Map(); signInAs(ROOKIE);
    let html = render(createElement(PitchStepPage), '/pitch/fresh-service', '/pitch/:stepKey');
    expect(lastOpenArgument).toBe(false);
    expect(html).toContain('Complete Intro to unlock');
    expect(html).not.toContain('SECRET LOCKED SCRIPT');
    checks = new Map([[1, { score: 75 }]]);
    expect(render(createElement(PitchStepPage), '/pitch/fresh-service', '/pitch/:stepKey')).toContain('SECRET LOCKED SCRIPT');
    expect(lastOpenArgument).toBe(false);
    checks = new Map();
    for (const person of NON_FIRST_YEARS) {
      signInAs(person);
      html = render(createElement(PitchStepPage), '/pitch/fresh-service', '/pitch/:stepKey');
      expect(lastOpenArgument).toBe(true);
      expect(html).toContain('SECRET LOCKED SCRIPT');
      expect(html).not.toContain('to unlock');
      expect(html).not.toContain('lucide-lock');
    }
  });
  it('progress and Continue follow real video checks for everyone, whether or not they have to pass', () => {
    for (const person of [ROOKIE, NON_FIRST_YEARS[1]]) {
      signInAs(person);
      checks = new Map();
      let html = plain(render(createElement(PitchTrackPage)));
      expect(html).toContain('0 of 6 sections passed');
      expect(html).toMatch(/href="\/app\/training\/pitch\/intro">Continue/);
      checks = new Map([[1, { score: 75 }], [3, { score: 74 }]]);
      html = plain(render(createElement(PitchTrackPage)));
      expect(html).toContain('1 of 6 sections passed');
      expect(html).toContain('aria-valuenow="1"');
      expect(html).toMatch(/href="\/app\/training\/pitch\/fresh-thesis">Continue/);
      checks = new Map(PITCH_CHAPTERS.map((chapter) => [chapter.number, { score: 75 }]));
      html = plain(render(createElement(PitchTrackPage)));
      expect(html).toContain('6 of 6 sections passed');
      expect(html).toMatch(/href="\/app\/training\/summer-sales-manual">Continue/);
    }
  });
  it('lesson navigation shows section position and keeps Back and Next within the section', () => {
    checks = new Map([[1, { score: 75 }]]); signInAs(ROOKIE);
    let html = plain(render(createElement(PitchStepPage), '/pitch/fresh-discovery', '/pitch/:stepKey'));
    expect(html).toContain('Part 2 of 3 · DIY / Fresh');
    expect(html).toMatch(/href="\/app\/training\/pitch\/fresh-thesis">[\s\S]*?Back<\/a>/);
    expect(html).toMatch(/href="\/app\/training\/pitch\/fresh-service">Next/);
    html = plain(render(createElement(PitchStepPage), '/pitch/fresh-service', '/pitch/:stepKey'));
    expect(html).toContain('Part 3 of 3 · DIY / Fresh');
    expect(html).toMatch(/href="\/app\/training\/pitch">Back to map · video check/);
    expect(html).not.toContain('href="/app/training/pitch/switch-thesis"');
  });
  it('Sales Manual and Videos stay locked for a rookie until Learn Your Pitch is passed, and are open for a veteran, a manager and the owner', () => {
    complete = false; checks = new Map([[1, { score: 80 }]]); signInAs(ROOKIE);
    let html = render(createElement(TrainingPage));
    expect(html).toContain('Current section: DIY / Fresh');
    expect(html).not.toMatch(/Chapter \d of \d/);
    expect(html).toContain('Complete Learn Your Pitch to unlock');
    expect(html).not.toContain('href="/app/training/summer-sales-manual"');
    expect(html).not.toContain('href="/app/training/videos"');
    for (const Gate of [PitchVideoLibraryGate, PitchVideoPlayerGate]) {
      expect(render(createElement(Gate, null, 'PRIVATE VIDEO CONTENT'))).toContain('Videos locked');
      expect(render(createElement(Gate, null, 'PRIVATE VIDEO CONTENT'))).not.toContain('PRIVATE VIDEO CONTENT');
    }
    complete = true;
    html = render(createElement(TrainingPage));
    expect(html).toContain('href="/app/training/summer-sales-manual"');
    expect(html).toContain('href="/app/training/videos"');
    expect(render(createElement(PitchVideoLibraryGate, null, 'PRIVATE VIDEO CONTENT'))).toContain('PRIVATE VIDEO CONTENT');
    complete = false; checks = new Map();
    for (const person of NON_FIRST_YEARS) {
      signInAs(person);
      html = render(createElement(TrainingPage));
      expect(html).toContain('href="/app/training/summer-sales-manual"');
      expect(html).toContain('href="/app/training/videos"');
      expect(html).not.toContain('Complete Learn Your Pitch to unlock');
      expect(html).not.toContain('lucide-lock');
      for (const Gate of [PitchVideoLibraryGate, PitchVideoPlayerGate]) {
        expect(render(createElement(Gate, null, 'PRIVATE VIDEO CONTENT'))).toContain('PRIVATE VIDEO CONTENT');
      }
    }
  });
  it('the Next step card on Learn shows real counts: pitch sections until all pass, then Sales Manual lessons', () => {
    complete = false; checks = new Map([[1, { score: 80 }], [3, { score: 74 }]]); signInAs(ROOKIE);
    let html = plain(render(createElement(TrainingPage)));
    expect(html).toContain('17%');
    expect(html).toContain('1 of 6 chapters');
    expect(html).toContain(`href="/app/training/pitch/${steps[0].step_key}"`);
    complete = true; manualProgress = { next: { title: 'Door approach', route: '/app/training/summer-sales-manual/lesson-9' }, completedCount: 4, totalCount: 10 };
    html = plain(render(createElement(TrainingPage)));
    expect(html).toContain('40%');
    expect(html).toContain('4 of 10 lessons');
    expect(html).toContain('Door approach');
    expect(html).toMatch(/href="\/app\/training\/summer-sales-manual\/lesson-9">Continue/);
    manualProgress = { next: null, completedCount: 0, totalCount: 0 };
    html = plain(render(createElement(TrainingPage)));
    expect(html).toContain('0%');
    complete = false; checks = new Map();
  });
  it('Manager Material on Learn is for everyone but first-year reps: no cards and no page for a rookie', () => {
    expect(MANAGER_TRAINING_AUDIENCE).toBe('non-first-years');
    complete = true;
    const outside = [ROOKIE, { roleValue: 'recruiter', experienceValue: 'rookie' }, { roleValue: 'spectator', experienceValue: 'rookie' }];
    const inside = [
      { roleValue: 'rookie', experienceValue: 'veteran' },
      ...['manager', 'president', 'admin', 'owner'].map((roleValue) => ({ roleValue, experienceValue: 'rookie' })),
    ];
    // The Blueprint is the only manager card on Learn; the other manager pages stay in the app but are not listed here.
    const links = ['/app/training/manager-manual'];
    const notOnLearn = ['/app/training/management-basics', '/app/interview-process', '/app/manage?section=weekly-1on1s', '/app/training/manager'];
    for (const person of outside) {
      signInAs(person);
      expect(canSeeManagerTraining(role, experience)).toBe(false);
      const page = render(createElement(TrainingPage));
      expect(page).not.toContain('Manager Material');
      for (const link of [...links, ...notOnLearn]) expect(page).not.toContain(`href="${link}"`);
      expect(render(createElement(ManagerTrainingGate, null, 'MANAGER ONLY CONTENT'))).not.toContain('MANAGER ONLY CONTENT');
    }
    for (const person of inside) {
      signInAs(person);
      expect(canSeeManagerTraining(role, experience)).toBe(true);
      const page = render(createElement(TrainingPage));
      expect(page).toContain('Manager Material');
      for (const link of links) expect(page).toContain(`href="${link}"`);
      for (const link of notOnLearn) expect(page).not.toContain(`href="${link}"`);
      expect(render(createElement(ManagerTrainingGate, null, 'MANAGER ONLY CONTENT'))).toContain('MANAGER ONLY CONTENT');
    }
    complete = false;
    // Narrowing the one setting shuts returning reps out again and never lets a first-year rep in.
    expect(canSeeManagerTraining('rookie', 'veteran', 'managers')).toBe(false);
    expect(canSeeManagerTraining('manager', 'rookie', 'managers')).toBe(true);
    expect(canSeeManagerTraining('rookie', 'rookie', 'non-first-years')).toBe(false);
    expect(canSeeManagerTraining('recruiter', 'rookie', 'non-first-years')).toBe(false);
  });
});
