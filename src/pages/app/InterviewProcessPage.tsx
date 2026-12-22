import { useReducer, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { useAuth } from '@/hooks/useAuth';
import { isManagerOrAbove } from '@/lib/roles';
import { cn } from '@/lib/utils';

const CARD = 'rounded-2xl border border-white/[0.06] bg-card/40 p-5 sm:p-6';
const LINK = 'inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline';
const INTRO_SCRIPT = `Hey, nice to meet you. Tell me a little about yourself. What do you do for fun? What are you trying to do long-term? What made you interested in us?

Great, well, let me tell you a little about what we have going on. At Summit Trinity we run sales programs in pest control, fiber and life insurance, and we put people with the option that fits what they want.

Are you more interested in gaining a skill, or getting some quick cash?

Great, I'll give you a quick rundown of the options, then let me know what you want more information on.

Pest control is the best option if you want to become a high-level salesman. Think of it as a bootcamp. All summer you're training and working in sales every day, and you talk with thousands of people over the summer. It's for people who want to become the highest-level salesmen. You travel to one of our markets, and it's long days knocking on doors, talking to 80 to 120 people a day. You get so good because you talk with so many people and learn to sell to anyone. If you do well, there are leadership and manager paths after the summer. A lot of people start in pest control to get good.

Fiber is nice because it's a shorter commitment and you're helping people. It's bringing faster internet to smaller towns that have bad connections. It's done in short trips of a couple of weeks, and it's a simple conversation: do you want faster internet? The downside is that it's easier, so you don't become a high-level salesman the same way. It's more about quick money and flexibility, and you can pick when you go out.

Life insurance is a good fit if you want to build a professional sales skill and help families protect what matters to them. You learn how to have real conversations about people's futures, and there's training and licensing along the way. It's less about door volume, so you get fewer reps than pest control, but each conversation matters more.

There's a lot of opportunity here, but some options give you flexibility or quick money more than they make you elite. If your goal is to actually become great at sales, pest control is the best option because of the volume, the repetition, and how fast you improve.

Out of those options, which one do you want more information on?

(They pick one.)

What's a good time tomorrow for a 15-minute call to go over why [their option] and why our program? (If tomorrow isn't good: "I work from 8 am to 10 pm. Is there any time in there for 15 minutes?") Before our first call, make sure to watch this video and take this IQ test.`;
const FOLLOW_UP = `Make sure to have 30 minutes set aside for the IQ test and to send in your test results.
Take the IQ test: https://openpsychometrics.org/tests/FSIQ/
Make sure to watch the full video here too:
Why Pest Control: https://www.youtube.com/watch?v=gPJPKtI7Czw
Why Fiber: https://www.youtube.com/watch?v=AZ7DXgWhgNI
Why Life Insurance: https://www.youtube.com/watch?v=gYc1I9mS_6w
(Send only the one they picked.)`;
const STEPS = [
  'Intro call: quick, rapport first, name the options, book a 15-minute follow-up.',
  'After the intro call: send one why video, the IQ test, and lock the next call.',
  'First call (Interview 1): you are the interviewer. Check the video and IQ test.',
  'Next call (Interview 2): pay, hours, and the day to day.',
  'Interview 3: the closing call.',
];
const MANAGER_NOTES = [
  'Start with rapport. Get to know the candidate briefly.',
  'Find their goal early: building a skill (long-term growth) or quick cash (short-term money).',
  "Present Trinity's three options briefly: pest control, fiber, and life insurance.",
  'Position pest control as the best path for long-term success, without forcing it.',
  "Keep it simple and short. Don't over-talk.",
  'Once they pick, focus only on the option they chose.',
  'Always book a 15-minute follow-up call, and tell them to watch the video and take the IQ test before it.',
];
const FIRST_CALL_NOTES = [
  'Call it the first call, not the first interview.',
  "You are the interviewer, not the salesman. You're deciding if they fit, so don't pitch.",
  `Ask if they watched the video and did the IQ test. If they didn't, reschedule. Be firm, but not rude: "No worries, let's find a time once you've watched the video and finished the IQ test."`,
  `Ask: "What'd you think of the video? What stuck out?" Some people say they watched it when they didn't. If the answer is vague, dig deeper: "Why did that stick out to you?" "How will that help you?"`,
  'Ask their IQ score.',
  'Run the Interview 1 form as usual.',
  `Close: "Next call we'll go over pay, hours and the day to day. What time works tomorrow?" Book it before you hang up.`,
];

type Call = 'intro' | 'first';
type PracticeStep = { candidate: string; answer: string; why: string };
export const PRACTICES: Record<Call, { title: string; steps: PracticeStep[]; checklist: string[] }> = {
  intro: {
    title: 'Intro call',
    steps: [
      { candidate: "Hey, yeah, this is Jordan. What's this about?", answer: 'Hey Jordan, nice to meet you. Before I get into it, tell me a little about yourself. What do you do for fun?', why: 'Start with rapport. Get to know them before you talk about us.' },
      { candidate: "I'm in college, I play intramural basketball, and I worked at a gym last summer.", answer: "Love that. What are you trying to do long-term? And what made you interested in us?", why: "Learn their goal and why they're here." },
      { candidate: 'Honestly I want to get good at sales, but I also want to make some money this summer.', answer: 'That helps. At Summit Trinity we run sales programs in pest control, fiber and life insurance. Are you more interested in gaining a skill, or getting some quick cash?', why: 'Ask the skill-or-cash question early, and name our three options.' },
      { candidate: 'Probably the skill. I want to get good at sales.', answer: `Give the short rundown: pest control is the bootcamp for people who want to become high-level salesmen; fiber is a shorter, flexible trip helping people get faster internet; life insurance builds a professional sales skill helping families. Then: "Out of those, which one do you want more information on?"`, why: "Keep the rundown short. Don't over-talk, and don't pitch pay." },
      { candidate: 'Pest control sounds interesting. Tell me more about that.', answer: "Perfect. What's a good time tomorrow for a 15-minute call to go over why pest control and why our program? Before that call, make sure to watch the video and take the IQ test I send you.", why: 'Book the 15-minute follow-up and set expectations.' },
      { candidate: 'Tomorrow at 4 works.', answer: "Locked in, 4 tomorrow. Right after this I'll text you the Why Pest Control video and the IQ test. Have 30 minutes set aside for the test.", why: 'Schedule the next call right then, and send ONE why video plus the IQ test.' },
    ],
    checklist: ['Started with rapport', 'Asked skill or quick cash', 'Gave a short rundown of pest, fiber and life insurance', 'Booked the 15-minute follow-up', 'Told them to watch the video and take the IQ test', 'Sent one why video and the IQ test'],
  },
  first: {
    title: 'First call',
    steps: [
      { candidate: "Hey, I'm on. So what's this call?", answer: "Hey Jordan, good to see you again. This one's me getting to know you, no pressure. Did you get a chance to watch the video and finish the IQ test?", why: "Call it the first call. You're the interviewer, not the salesman." },
      { candidate: "Uh, I watched part of the video. I didn't do the IQ test yet.", answer: "No worries, but it's important you do both before we talk. Let's find a new time once you've watched the full video and finished the IQ test. What works tomorrow?", why: "If they didn't watch the video or do the IQ test, reschedule. Firm, but not rude." },
      { candidate: '(Next day) Okay, I watched the whole video and did the IQ test.', answer: "Awesome. What'd you think of the video? What stuck out?", why: 'This shows whether they really watched it.' },
      { candidate: 'It was cool. I liked it.', answer: 'What part was cool? Why did that stick out to you, and how do you think it would help you?', why: 'If the answer is vague, dig deeper.' },
      { candidate: 'The part about talking to so many people every day. I think that would make me way better at talking to anyone.', answer: 'Good answer. What was your IQ score?', why: 'Ask their IQ score.' },
      { candidate: 'I got a 112.', answer: `Continue getting to know them with the Interview 1 questions, then close: "Next call we'll go over pay, hours and the day to day. What time works tomorrow?"`, why: 'Book the next call before you hang up.' },
    ],
    checklist: ['Called it the first call and acted as the interviewer', 'Checked they watched the video and did the IQ test', "Rescheduled firmly but not rudely when they hadn't", 'Asked what stuck out in the video', 'Dug deeper when the answer was vague', 'Asked their IQ score', 'Booked the next call about pay, hours and the day to day'],
  },
};

type PracticeState = { call: Call; step: number; revealed: boolean; response: string; checked: number[] };
type PracticeAction = { type: 'pick'; call: Call } | { type: 'reveal' } | { type: 'next' } | { type: 'response'; value: string } | { type: 'check'; index: number };
export const initialPractice: PracticeState = { call: 'intro', step: 0, revealed: false, response: '', checked: [] };
export function practiceReducer(state: PracticeState, action: PracticeAction): PracticeState {
  switch (action.type) {
    case 'pick': return { ...initialPractice, call: action.call, checked: [] };
    case 'reveal': return { ...state, revealed: true };
    case 'response': return { ...state, response: action.value };
    case 'next': return state.revealed && state.step < PRACTICES[state.call].steps.length
      ? { ...state, step: state.step + 1, revealed: false, response: '' } : state;
    case 'check': return action.index >= 0 && action.index < PRACTICES[state.call].checklist.length
      ? { ...state, checked: state.checked.includes(action.index) ? state.checked.filter(i => i !== action.index) : [...state.checked, action.index] } : state;
  }
}

function GuideCard({ title, copy, children }: { title: string; copy?: string; children: ReactNode }) {
  const copyText = async () => {
    try { await navigator.clipboard.writeText(copy!); toast.success('Copied.'); }
    catch { toast.error('Could not copy. Select the text and copy it manually.'); }
  };
  return <section className={CARD}>
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {copy && <Button variant="outline" size="sm" aria-label={`Copy ${title}`} onClick={copyText}>Copy</Button>}
    </div>
    <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
  </section>;
}
function Notes({ items }: { items: string[] }) {
  return <ul className="list-disc space-y-2 pl-5">{items.map(item => <li key={item}>{item}</li>)}</ul>;
}
function LinkedText({ text }: { text: string }) {
  return <p className="whitespace-pre-wrap break-words">{text.split(/(https:\/\/[^\s]+)/g).map((part, i) => part.startsWith('https://')
    ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">{part}</a> : part)}</p>;
}
export function RecruitingPractice() {
  const [state, dispatch] = useReducer(practiceReducer, initialPractice);
  const practice = PRACTICES[state.call];
  const step = practice.steps[state.step];
  return <div className="space-y-5">
    <div className="flex flex-wrap gap-2" aria-label="Pick a practice">
      {(['intro', 'first'] as const).map(call => <Button key={call} variant={state.call === call ? 'default' : 'outline'} aria-pressed={state.call === call} onClick={() => dispatch({ type: 'pick', call })}>{PRACTICES[call].title}</Button>)}
    </div>
    <section className={CARD}>
      {step ? <>
        <p className="mb-4 text-sm text-muted-foreground" role="status">Step {state.step + 1} of {practice.steps.length}</p>
        <div className="mb-5 rounded-2xl rounded-tl-sm border border-border/50 bg-secondary/50 p-4">
          <h2 className="mb-2 text-xs font-semibold text-muted-foreground">Candidate</h2>
          <p className="text-sm leading-relaxed text-foreground">{step.candidate}</p>
        </div>
        <label htmlFor="recruiting-practice-response" className="mb-3 block text-sm text-foreground">Your turn. Say what you'd say out loud, or type it.</label>
        <Textarea id="recruiting-practice-response" value={state.response} onChange={e => dispatch({ type: 'response', value: e.target.value })} className="mb-4 min-h-28" />
        {!state.revealed ? <Button onClick={() => dispatch({ type: 'reveal' })}>Show a strong answer</Button> : <>
          <div className="mb-4 rounded-2xl border border-primary/20 bg-primary/5 p-4" aria-live="polite">
            <h2 className="mb-2 text-sm font-semibold text-primary">Strong answer</h2>
            <p className="text-sm leading-relaxed text-foreground">{step.answer}</p>
            <p className="mt-3 text-sm text-muted-foreground"><strong className="font-semibold">Why: </strong>{step.why}</p>
          </div>
          <Button onClick={() => dispatch({ type: 'next' })}>Next</Button>
        </>}
      </> : <>
        <h2 className="mb-2 text-lg font-semibold">What good looks like</h2>
        <p className="mb-5 text-sm text-muted-foreground" role="status">{state.checked.length} of {practice.checklist.length}</p>
        <div className="space-y-3">{practice.checklist.map((item, index) => <label key={item} className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-relaxed">
          <Checkbox className="mt-1" checked={state.checked.includes(index)} onCheckedChange={() => dispatch({ type: 'check', index })} />{item}
        </label>)}</div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => dispatch({ type: 'pick', call: state.call })}>Practice again</Button>
          <Button variant="outline" onClick={() => dispatch({ type: 'pick', call: state.call === 'intro' ? 'first' : 'intro' })}>Try the other call</Button>
        </div>
      </>}
    </section>
  </div>;
}
export default function InterviewProcessPage() {
  const { role, profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const practiceTab = params.get('tab') === 'practice' || (!params.has('tab') && location.hash === '#practice');
  const managerBack = isManagerOrAbove(role);
  // Forms are open to everyone who is not a first-year rep.
  const canOpenForms = isManagerOrAbove(role) || profile?.experience === 'veteran';
  return <AppLayout>
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <PageBackButton to={managerBack ? '/app/manage?section=interviews' : '/app/recruits'} label={managerBack ? 'Manage' : 'Recruits'} />
      <PageHeader title="Interview process" context="Intro call, first call, and practice for recruiting calls." className="mb-6" />
      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Interview process">
        {[{ key: 'process', label: 'The process' }, { key: 'practice', label: 'Practice a recruiting call' }].map(tab => {
          const active = practiceTab === (tab.key === 'practice');
          return <button key={tab.key} id={`interview-tab-${tab.key}`} role="tab" aria-selected={active} aria-controls="interview-tab-panel" onClick={() => setParams(previous => { const next = new URLSearchParams(previous); next.set('tab', tab.key); return next; })} className={cn('micro-label min-h-10 rounded-full border px-4 transition-all duration-180', active ? 'border-primary/25 bg-primary/10 !text-primary' : 'border-border/50 hover:border-border/80 hover:text-foreground')}>{tab.label}</button>;
        })}
      </div>
      <div id="interview-tab-panel" role="tabpanel" aria-labelledby={`interview-tab-${practiceTab ? 'practice' : 'process'}`}>
        {practiceTab ? <RecruitingPractice /> : <div className="space-y-5">
          <GuideCard title="The steps"><Notes items={STEPS} /></GuideCard>
          <GuideCard title="Intro call: manager notes"><Notes items={MANAGER_NOTES} /></GuideCard>
          <GuideCard title="Intro call script" copy={INTRO_SCRIPT}><p className="whitespace-pre-wrap">{INTRO_SCRIPT}</p></GuideCard>
          <GuideCard title="After the intro call" copy={FOLLOW_UP}>
            <p>Send this right after the intro call. Only send the ONE why video for the option they picked. Schedule their next call with them right then, and send the why video and the IQ test.</p>
            <LinkedText text={FOLLOW_UP} />
          </GuideCard>
          <GuideCard title="First call (Interview 1)"><Notes items={FIRST_CALL_NOTES} />{canOpenForms && <Link className={LINK} to="/app/interviews/1">Open Interview 1 form</Link>}</GuideCard>
          <GuideCard title="Next call (Interview 2): pay, hours, and the day to day">
            <p>Go over how pay works, the hours, and what a normal day looks like. Have them explain pay back to you. Pay details are said out loud or shown on screen only, never written down or texted. Book Interview 3 before you hang up.</p>
            {canOpenForms && <Link className={LINK} to="/app/interviews/2">Open Interview 2 form</Link>}
          </GuideCard>
          <GuideCard title="Interview 3: the closing call">
            <p>This is the decision call. Go over pros, cons and goals, and make the offer if they're a fit. Promise nothing beyond what the paperwork says.</p>
            {canOpenForms && <Link className={LINK} to="/app/interviews/3">Open Interview 3 form</Link>}
          </GuideCard>
        </div>}
      </div>
    </main>
  </AppLayout>;
}
