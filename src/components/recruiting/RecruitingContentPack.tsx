import { useRecruitingContent, type RecruitingContent } from '@/hooks/usePublicRecruiting';

const hasPayLanguage = (text: string) => /\b(?:pay|paid|payments?|earn(?:s|ing|ings)?|income|commissions?|compensation|salary|money|revenue)\b|[$£€]/i.test(text);

function toEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtube.com')) {
      const id = u.searchParams.get('v');
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (u.hostname === 'youtu.be') return `https://www.youtube.com/embed${u.pathname}`;
    if (u.hostname.includes('vimeo.com')) return `https://player.vimeo.com/video${u.pathname}`;
    return null;
  } catch {
    return null;
  }
}

function HeroVideo({ url }: { url: string }) {
  const embed = toEmbed(url);
  return (
    <section className="py-10 md:py-14">
      <div className="mx-auto max-w-3xl px-6">
        {embed ? (
          <div
            className="relative w-full overflow-hidden rounded-2xl border border-border"
            style={{ aspectRatio: '16 / 9' }}
          >
            <iframe
              src={embed}
              title="Trinity"
              className="absolute inset-0 h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-2xl border border-border bg-card/60 px-5 py-4 text-center text-sm font-semibold text-primary transition-colors hover:border-primary/40"
          >
            Watch the video
          </a>
        )}
      </div>
    </section>
  );
}

function Timeline({ steps }: { steps: RecruitingContent['timeline'] }) {
  return (
    <section className="border-t border-border py-10 md:py-16">
      <div className="mx-auto max-w-3xl px-6">
        <h2 className="mb-5 md:mb-8 text-center text-2xl font-black tracking-wide text-foreground md:text-3xl">
          A day in the life
        </h2>
        <ol className="space-y-4">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-4 rounded-xl border border-border bg-card/60 p-5">
              <div className="min-w-[64px] pt-0.5 text-[12px] font-bold uppercase tracking-wider text-primary">
                {s.time_label || `Step ${i + 1}`}
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-bold text-foreground">{s.title}</p>
                {s.body && (
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Faq({ items }: { items: RecruitingContent['faq'] }) {
  return (
    <section className="border-t border-border py-10 md:py-16">
      <div className="mx-auto max-w-3xl px-6">
        <h2 className="mb-5 md:mb-8 text-center text-2xl font-black tracking-wide text-foreground md:text-3xl">
          Straight answers
        </h2>
        <div className="space-y-3">
          {items.map((f, i) => (
            <div key={i} className="rounded-xl border border-border bg-card/60 p-5">
              <p className="text-[15px] font-bold text-foreground">{f.question}</p>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {f.answer}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Testimonials({ items }: { items: RecruitingContent['testimonials'] }) {
  return (
    <section className="border-t border-border py-10 md:py-16">
      <div className="mx-auto max-w-5xl px-6">
        <h2 className="mb-5 md:mb-8 text-center text-2xl font-black tracking-wide text-foreground md:text-3xl">
          First-summer reps
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((t, i) => (
            <div key={i} className="rounded-xl border border-border bg-card/60 p-5">
              {/* Pass 189: the money figure is not shown on a public route. */}
              {t.quote && (
                <p className="text-sm leading-relaxed text-muted-foreground">“{t.quote}”</p>
              )}
              {t.school && <p className="text-[12px] text-muted-foreground">{t.school}</p>}
            </div>
          ))}

        </div>
      </div>
    </section>
  );
}

/** Admin-editable content blocks. Each one renders only when it has content. */
export function RecruitingContentPack() {
  const content = useRecruitingContent();
  if (!content) return null;

  const heroVideo = content.settings.recruiting_content_hero_video_url;
  const timeline = content.timeline.filter((step) => !hasPayLanguage([step.time_label, step.title, step.body].join(' ')));
  const faq = content.faq.filter((item) => !hasPayLanguage([item.question, item.answer].join(' ')));
  const testimonials = content.testimonials.filter((item) => !hasPayLanguage([item.quote, item.school].join(' ')));

  if (!heroVideo && timeline.length === 0 && faq.length === 0 && testimonials.length === 0) return null;

  return (
    <>
      {heroVideo && <HeroVideo url={heroVideo} />}
      {timeline.length > 0 && <Timeline steps={timeline} />}
      {faq.length > 0 && <Faq items={faq} />}
      {testimonials.length > 0 && <Testimonials items={testimonials} />}
    </>
  );
}
