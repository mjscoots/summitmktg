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
let checks = new Map<number, { score: number }>();
let complete = false;
let bypass = false;
let viewAll = false;
let checksLoading = false;
let role = 'owner';
let experience = 'rookie';
let lastOpenArgument: boolean | undefined;
mock.module('@/components/layout/AppLayout', () => ({ AppLayout: ({ children }: { children: ReactNode }) => children }));
mock.module('@/components/training/ChapterVideoCheck', () => ({
  ChapterVideoCheck: ({ ready }: { ready: boolean }) => createElement('li', null, 'Chapter video check', ready ? 'Video check ready' : 'Unlock this chapter to start the video check.'),
}));
mock.module('@/hooks/useNextManualChapter', () => ({ useNextManualChapter: () => null }));
mock.module('@/hooks/useAuth', () => ({ useAuth: () => ({ role, profile: { experience } }) }));
mock.module('@/integrations/supabase/client', () => ({ supabase: { from: () => { throw new Error('Tests must never access data'); } } }));
mock.module('@/hooks/usePitchTrack', () => ({
  usePitchTrack: () => ({ steps, chapters: buildPitchChapters(steps), latestByChapter: checks, progress: new Map(), complete, bypass, viewAll, canViewAll: true, setViewAll: () => {}, isLoading: false, stepsLoading: false, checksLoading, hasStarted: false, nextStep: steps[0], refreshChecks: async () => {} }),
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
const { PitchForkPanel } = await import('@/components/training/PitchForkModal');
const { canUsePitchViewAll } = await import('@/hooks/usePitchViewAll');
const { PitchVideoLibraryGate, PitchVideoPlayerGate } = await import('@/components/training/TrainingGates');
function render(component: ReactNode, path = '/test', route = '/test') {
  return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] }, createElement(Routes, null, createElement(Route, { path: route, element: component }))));
}
describe('Learn locks with mocked data only', () => {
  it('the page is one map: no chapter list, no Roadmap chapter, every lesson once in order, Backyard naming', () => {
    checks = new Map(); viewAll = true; bypass = false;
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
  it('while the video checks are still loading the map is drawn but no section, step, check or fork is open, even with View all on', () => {
    for (const viewAllValue of [false, true]) {
      checks = new Map(); viewAll = viewAllValue; bypass = true; checksLoading = true;
      const page = plain(render(createElement(PitchTrackPage)));
      const html = page.slice(page.indexOf('aria-label="Pitch map"'));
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
    }
    checksLoading = false; viewAll = false; bypass = false;
  });
  it('with View all off, owners, managers and veterans have the same locks as rookies', () => {
    checks = new Map(); viewAll = false;
    const cases = [
      { roleValue: 'rookie', experienceValue: 'rookie', bypassValue: false },
      { roleValue: 'owner', experienceValue: 'rookie', bypassValue: true },
      { roleValue: 'manager', experienceValue: 'rookie', bypassValue: true },
      { roleValue: 'rookie', experienceValue: 'veteran', bypassValue: true },
    ];
    for (const { roleValue, experienceValue, bypassValue } of cases) {
      role = roleValue; experience = experienceValue; bypass = bypassValue;
      const page = plain(render(createElement(PitchTrackPage)));
      const html = page.slice(page.indexOf('aria-label="Pitch map"'));
      expect(mapSection(html, 1)).toContain('href="/app/training/pitch/intro"');
      expect(mapSection(html, 1)).toContain('data-state="current"');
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
    }
    role = 'owner'; experience = 'rookie';
  });
  it('passing a video check opens exactly the next section and the fork, and checks the passed one', () => {
    checks = new Map([[1, { score: 75 }]]); viewAll = false; bypass = false;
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
  });
  it('with View all on, every step is a working link, and nothing is marked passed', () => {
    checks = new Map(); bypass = false; viewAll = true;
    const page = plain(render(createElement(PitchTrackPage)));
    expect(page).toContain('View all is on.');
    const html = page.slice(page.indexOf('aria-label="Pitch map"'));
    expect([...html.matchAll(/href="\/app\/training\/pitch\/([^"]+)"/g)].map((match) => match[1])).toEqual(MAP_KEYS);
    expect(html).not.toContain('aria-disabled="true"');
    expect(html).not.toContain('opacity-50');
    expect(html).not.toContain('data-state="passed"');
    expect(html).not.toContain('data-state="locked"');
    expect(html).toMatch(/data-map-fork="true" data-state="open"><button/);
  });
  it('View all is for the owner and managers only, never regular reps', () => {
    for (const role of ['owner', 'admin', 'president', 'manager']) expect(canUsePitchViewAll(role)).toBe(true);
    for (const role of ['rookie', 'spectator', 'recruiter', '', null, undefined]) expect(canUsePitchViewAll(role)).toBe(false);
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
    checks = new Map([[1, { score: 90 }]]); viewAll = false; bypass = false;
    const html = render(createElement(PitchStepPage), '/pitch/fresh-service', '/pitch/:stepKey');
    const strip = html.match(/<a[^>]*aria-label="Open the pitch map"[\s\S]*?<\/a>/)?.[0] ?? '';
    expect(strip).toContain('href="/app/training/pitch"');
    expect([...strip.matchAll(/data-mini-section="(\d)"/g)].map((match) => match[1])).toEqual(['1', '3', '4', '5', '6', '7']);
    expect(strip).toMatch(/data-mini-section="1" data-passed="true"/);
    expect(strip).toMatch(/data-mini-section="3" data-current="true"/);
    expect([...strip.matchAll(/data-current="true"/g)]).toHaveLength(1);
    expect([...strip.matchAll(/data-passed="true"/g)]).toHaveLength(1);
  });
  it('direct locked part links reject a bypass unless View all is on or the chapter is really unlocked', () => {
    checks = new Map(); viewAll = false;
    for (const bypassValue of [false, true]) {
      bypass = bypassValue;
      const html = render(createElement(PitchStepPage), '/pitch/fresh-service', '/pitch/:stepKey');
      expect(lastOpenArgument).toBe(false);
      expect(html).toContain('Complete Intro to unlock');
      expect(html).not.toContain('SECRET LOCKED SCRIPT');
    }
    bypass = false; viewAll = true;
    expect(render(createElement(PitchStepPage), '/pitch/fresh-service', '/pitch/:stepKey')).toContain('SECRET LOCKED SCRIPT');
    expect(lastOpenArgument).toBe(true);
    checks = new Map([[1, { score: 75 }]]); viewAll = false;
    expect(render(createElement(PitchStepPage), '/pitch/fresh-service', '/pitch/:stepKey')).toContain('SECRET LOCKED SCRIPT');
    expect(lastOpenArgument).toBe(false);
  });
  it('progress and Continue follow real video checks, not View all or part progress', () => {
    checks = new Map(); viewAll = true; bypass = true;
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
  });
  it('lesson navigation shows section position and keeps Back and Next within the section', () => {
    checks = new Map([[1, { score: 75 }]]); viewAll = false; bypass = false;
    let html = plain(render(createElement(PitchStepPage), '/pitch/fresh-discovery', '/pitch/:stepKey'));
    expect(html).toContain('Part 2 of 3 · DIY / Fresh');
    expect(html).toMatch(/href="\/app\/training\/pitch\/fresh-thesis">[\s\S]*?Back<\/a>/);
    expect(html).toMatch(/href="\/app\/training\/pitch\/fresh-service">Next/);
    html = plain(render(createElement(PitchStepPage), '/pitch/fresh-service', '/pitch/:stepKey'));
    expect(html).toContain('Part 3 of 3 · DIY / Fresh');
    expect(html).toMatch(/href="\/app\/training\/pitch">Back to map · video check/);
    expect(html).not.toContain('href="/app/training/pitch/switch-thesis"');
  });
  it('training cards stay locked while manager and veteran bypasses open both video gates', () => {
    bypass = true; viewAll = true; complete = false;
    checks = new Map([[1, { score: 80 }]]);
    const html = render(createElement(TrainingPage));
    expect(html).toContain('Current section: DIY / Fresh');
    expect(html).not.toMatch(/Chapter \d of \d/);
    expect(html).not.toContain('href="/app/training/summer-sales-manual"');
    expect(html).not.toContain('href="/app/training/videos"');
    for (const [roleValue, experienceValue] of [['manager', 'rookie'], ['rookie', 'veteran']]) {
      role = roleValue; experience = experienceValue;
      for (const Gate of [PitchVideoLibraryGate, PitchVideoPlayerGate]) {
        expect(render(createElement(Gate, null, 'PRIVATE VIDEO CONTENT'))).toContain('PRIVATE VIDEO CONTENT');
      }
    }
    role = 'rookie'; experience = 'rookie'; bypass = false; viewAll = false;
    for (const Gate of [PitchVideoLibraryGate, PitchVideoPlayerGate]) {
      expect(render(createElement(Gate, null, 'PRIVATE VIDEO CONTENT'))).toContain('Videos locked');
      expect(render(createElement(Gate, null, 'PRIVATE VIDEO CONTENT'))).not.toContain('PRIVATE VIDEO CONTENT');
    }
    complete = true;
    expect(render(createElement(TrainingPage))).toContain('href="/app/training/videos"');
    expect(render(createElement(PitchVideoLibraryGate, null, 'PRIVATE VIDEO CONTENT'))).toContain('PRIVATE VIDEO CONTENT');
  });
});
