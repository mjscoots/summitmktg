import { describe, expect, it, mock } from 'bun:test';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { buildPitchChapters, chapterLocked } from '@/lib/pitchChapters';

const steps = [
  { id: 'intro', step_key: 'intro', title: 'Intro part', script_md: 'Intro script' },
  { id: 'service', step_key: 'fresh-service', title: 'Locked part', script_md: 'SECRET LOCKED SCRIPT' },
];
let checks = new Map<number, { score: number }>();
let complete = false;
let bypass = false;
let viewAll = false;
let lastOpenArgument: boolean | undefined;
mock.module('@/components/layout/AppLayout', () => ({ AppLayout: ({ children }: { children: ReactNode }) => children }));
mock.module('@/components/training/ChapterVideoCheck', () => ({
  ChapterVideoCheck: ({ ready }: { ready: boolean }) => createElement('li', null, 'Chapter video check', ready ? 'Video check ready' : 'Unlock this chapter to start the video check.'),
}));
mock.module('@/hooks/useNextManualChapter', () => ({ useNextManualChapter: () => null }));
mock.module('@/hooks/useAuth', () => ({ useAuth: () => ({ role: 'owner', profile: { experience: 'rookie' } }) }));
mock.module('@/integrations/supabase/client', () => ({ supabase: { from: () => { throw new Error('Tests must never access data'); } } }));
mock.module('@/hooks/usePitchTrack', () => ({
  usePitchTrack: () => ({ steps, chapters: buildPitchChapters(steps), latestByChapter: checks, progress: new Map(), complete, bypass, viewAll, canViewAll: true, setViewAll: () => {}, isLoading: false, hasStarted: false, nextStep: steps[0], refreshChecks: async () => {} }),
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
const { PitchVideoLibraryGate, PitchVideoPlayerGate } = await import('@/components/training/TrainingGates');
function render(component: ReactNode, path = '/test', route = '/test') {
  return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] }, createElement(Routes, null, createElement(Route, { path: route, element: component }))));
}
describe('Learn locks with mocked data only', () => {
  it('with View all off, locked chapters stay dimmed, padlocked, non-expandable and hide parts for either bypass value', () => {
    checks = new Map();
    viewAll = false;
    for (const bypassValue of [false, true]) {
      bypass = bypassValue;
      const html = render(createElement(PitchTrackPage));
      // Chapter 2 is the always-unlocked Roadmap, so the first locked chapter is Chapter 3.
      const roadmapSection = html.match(/<section[^>]*aria-label="Chapter 2"[\s\S]*?<\/section>/)?.[0] ?? '';
      expect(roadmapSection).toContain('Interactive Map');
      expect(roadmapSection).toContain('<button');
      expect(roadmapSection).not.toContain('opacity-50');
      expect(roadmapSection).not.toContain('lucide-lock');
      const lockedSection = html.match(/<section[^>]*aria-label="Chapter 3"[\s\S]*?<\/section>/)?.[0] ?? '';
      expect(lockedSection).toContain('DIY / Fresh Path');
      expect(lockedSection).toContain('opacity-50');
      expect(lockedSection).toContain('lucide-lock');
      expect(lockedSection).not.toContain('<button');
      expect(lockedSection).not.toContain('<a');
      expect(lockedSection).not.toContain('Locked part');
    }
  });
  it('with View all on, a locked chapter opens for viewing but its video check remains locked', () => {
    checks = new Map(); bypass = false; viewAll = true;
    const html = render(createElement(PitchTrackPage), '/test?chapter=3');
    const lockedSection = html.match(/<section[^>]*aria-label="Chapter 3"[\s\S]*?<\/section>/)?.[0] ?? '';
    expect(lockedSection).toContain('DIY / Fresh Path');
    expect(lockedSection).toContain('<button');
    expect(lockedSection).not.toContain('opacity-50');
    expect(lockedSection).toContain('Locked part');
    expect(lockedSection).toContain('href="/app/training/pitch/fresh-service"');
    expect(lockedSection).toContain('Chapter video check');
    expect(lockedSection).toContain('Unlock this chapter to start the video check.');
  });
  it('direct locked part links show the script only with View all on or real chapter completion', () => {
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
  it('training cards and both video gates ignore role and overview bypasses until completion', () => {
    bypass = true; viewAll = true; complete = false;
    const html = render(createElement(TrainingPage));
    expect(html).not.toContain('href="/app/training/summer-sales-manual"');
    expect(html).not.toContain('href="/app/training/videos"');
    for (const Gate of [PitchVideoLibraryGate, PitchVideoPlayerGate]) {
      expect(render(createElement(Gate, null, 'PRIVATE VIDEO CONTENT'))).toContain('Videos locked');
      expect(render(createElement(Gate, null, 'PRIVATE VIDEO CONTENT'))).not.toContain('PRIVATE VIDEO CONTENT');
    }
    complete = true;
    expect(render(createElement(TrainingPage))).toContain('href="/app/training/videos"');
    expect(render(createElement(PitchVideoLibraryGate, null, 'PRIVATE VIDEO CONTENT'))).toContain('PRIVATE VIDEO CONTENT');
  });
});
