/**
 * #1240 Recruit texts for the 3-call rookie interview (Dec 4 2026).
 * Recruits get these texts, never an /app link.
 * v1Intro and v2Summer are live Dec 7 re-edited vertical videos used in recruit texts.
 * introDrive and payDrive remain legacy fallbacks; v5Parents is not recorded yet.
 * No comp numbers in any text. Pay details live in the paperwork.
 */
export const RECRUIT_VIDEOS: {
  introDrive: string;
  payDrive: string;
  v1Intro: string | null;
  v2Summer: string | null;
  v5Parents: string | null;
} = {
  introDrive: 'https://drive.google.com/file/d/1b12LAcdRY9rvUC_CcT0cpUyyPD-GuxSN/view',
  payDrive: 'https://drive.google.com/file/d/1zjI04-xY-wdazHnVTn3CzU3MU8VbPk1t/view',
  v1Intro: 'https://c--e1310557-98f4-4d49-a255-7e2b34d70f35-prod.lovable.cloud/storage/v1/object/public/recruit-videos/trinity-intro-2026-12.mp4',
  v2Summer: 'https://c--e1310557-98f4-4d49-a255-7e2b34d70f35-prod.lovable.cloud/storage/v1/object/public/recruit-videos/trinity-pay-scale-2026-12.mp4',
  v5Parents: null,
};

export const PARENTS_PAGE = 'https://summitmktgsales.com/parents';
/** Mathew's Calendly. ONLY for a fresh rookie's call 3 (decision call). Never for call 1 or 2. */
export const MATHEW_DECISION_CALL = 'https://calendly.com/mathewjoyce/interviews';
export const OWN_LINK_PLACEHOLDER = '[your booking link]';

export type RecruitTextStep = 'before1' | 'after1' | 'after2' | 'call3Fresh' | 'call3Other';

export const RECRUIT_TEXT_LABELS: Record<RecruitTextStep, string> = {
  before1: 'Copy recruit text',
  after1: 'Copy recruit text',
  after2: 'Copy recruit text',
  call3Fresh: 'Copy call 3 text (fresh rookie)',
  call3Other: 'Copy call 3 text (everyone else)',
};

export function recruitText(step: RecruitTextStep, firstName = '', fromName = ''): string {
  const hi = firstName ? `Hey ${firstName}` : 'Hey';
  const me = fromName ? `, it's ${fromName} with Summit` : ', it is Summit';
  const intro = RECRUIT_VIDEOS.v1Intro ?? RECRUIT_VIDEOS.introDrive;
  const pay = RECRUIT_VIDEOS.v2Summer ?? RECRUIT_VIDEOS.payDrive;
  switch (step) {
    case 'before1':
      return `${hi}${me}. Watch this quick intro before we talk: ${intro}\nWhat time works for a quick call today or tomorrow?`;
    case 'after1':
      return `${hi}, good talking. Next step, watch this one on how the summer works: ${pay}\nStarts run May through June, and late-May college starts are welcome. See you on our next call.`;
    case 'after2':
      return `${hi}, here is a page for your parents: ${PARENTS_PAGE}${RECRUIT_VIDEOS.v5Parents ? `\nAnd a short video for them: ${RECRUIT_VIDEOS.v5Parents}` : ''}\nTalk to them before our next call.`;
    case 'call3Fresh':
      return `${hi}, last step is a quick decision call with Mathew. Grab a time here: ${MATHEW_DECISION_CALL}`;
    case 'call3Other':
      return `${hi}, grab a time for our last call here: ${OWN_LINK_PLACEHOLDER}`;
  }
}
