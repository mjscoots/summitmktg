import { describe, expect, it, mock } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

let role = 'rookie';
let experience = 'rookie';
mock.module('@/hooks/useAuth', () => ({ useAuth: () => ({ role, profile: { experience } }) }));
mock.module('@/components/layout/AppLayout', () => ({ AppLayout: ({ children }: { children: React.ReactNode }) => children }));
const { default: InterviewProcessPage, initialPractice, practiceReducer, PRACTICES } = await import('../InterviewProcessPage');

function renderGuide() {
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(InterviewProcessPage)));
}
describe('scripted recruiting practice rules', () => {
  it('requires revealing the answer before advancing, without requiring typed input', () => {
    expect(practiceReducer(initialPractice, { type: 'next' }).step).toBe(0);
    const revealed = practiceReducer(initialPractice, { type: 'reveal' });
    expect(practiceReducer(revealed, { type: 'next' })).toEqual({ ...initialPractice, step: 1 });
  });
  it('ends each call after six steps and scores its own checklist', () => {
    for (const call of ['intro', 'first'] as const) {
      let state = practiceReducer(initialPractice, { type: 'pick', call });
      for (let i = 0; i < 6; i++) {
        state = practiceReducer(practiceReducer(state, { type: 'reveal' }), { type: 'next' });
      }
      expect(state.step).toBe(6);
      expect(PRACTICES[call].steps[state.step]).toBeUndefined();
      expect(PRACTICES[call].checklist.length).toBe(call === 'intro' ? 6 : 7);
      state = practiceReducer(state, { type: 'check', index: 0 });
      expect(state.checked.length).toBe(1);
      expect(practiceReducer(state, { type: 'check', index: 0 }).checked.length).toBe(0);
    }
  });
  it('clears optional text, revealed answers and checklist ticks when restarting or switching calls', () => {
    const dirty = { ...initialPractice, step: 6, response: 'My answer', revealed: true, checked: [0, 1] };
    expect(practiceReducer(dirty, { type: 'pick', call: 'intro' })).toEqual(initialPractice);
    expect(practiceReducer(dirty, { type: 'pick', call: 'first' })).toEqual({ ...initialPractice, call: 'first' });
  });
  it('shows the interview form links to everyone but first-year reps', () => {
    for (const nextRole of ['rookie', 'recruiter', 'president', 'manager', 'admin', 'owner']) {
      for (const nextExperience of ['rookie', 'veteran']) {
        role = nextRole;
        experience = nextExperience;
        const html = renderGuide();
        const allowed = ['president', 'manager', 'admin', 'owner'].includes(role) || experience === 'veteran';
        for (const number of [1, 2, 3]) expect(html.includes(`href="/app/interviews/${number}"`)).toBe(allowed);
      }
    }
    experience = 'rookie';
  });
});
