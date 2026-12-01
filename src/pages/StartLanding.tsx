import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Wordmark } from "@/components/brand/Wordmark";
import SummerSection from "@/components/recruiting/SummerSection";
import { setPageMeta } from "@/lib/pageMeta";

const BOOKING_URL = "https://calendly.com/mathewjoyce/interviews";
const INSTAGRAM_URL = "https://instagram.com/trntyhq";
const ORANGE = "#FF6A00";

const linkCls = "font-semibold underline underline-offset-4 hover:opacity-80";
const footLink =
  "inline-flex min-h-11 items-center rounded-xl px-2 text-sm text-muted-foreground transition-colors hover:text-primary";
const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00] focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function Ctas() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
      <Link
        to="/apply"
        className={`inline-flex min-h-12 items-center justify-center rounded-xl px-6 font-bold text-[#0A0A0F] ${focusRing}`}
        style={{ backgroundColor: ORANGE }}
      >
        Request a seat
      </Link>
      <a
        href={BOOKING_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex min-h-12 items-center justify-center rounded-xl border border-border px-6 font-semibold text-foreground hover:border-[#FF6A00] ${focusRing}`}
      >
        Book a time
      </a>
      <a
        href={INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex min-h-12 items-center justify-center rounded-xl border border-border px-6 font-semibold text-foreground hover:border-[#FF6A00] ${focusRing}`}
      >
        DM SUMMIT on @trntyhq
      </a>
    </div>
  );
}

const LANES = [
  { tag: "01 / Pest", name: "Pest control", line: "The summer product. Homes and businesses.", detail: "The main season runs through August. Starts run May through June.", to: "/apply/rookie?vertical=Pest" },
  { tag: "02 / Fiber", name: "Fiber internet", line: "The winter product. Homes, in person. Sells year-round.", detail: "Sold to homes in areas where the network has already been built.", to: "/apply/rookie?vertical=Fiber" },
  { tag: "03 / Life", name: "Life insurance", line: "Its own lane. Families. Requires a state license to sell.", detail: "Leave your details and a manager will walk you through the licensing step.", to: "/apply/rookie?vertical=Life" },
];

const STEPS = [
  { title: "Request a seat", body: "Start on the rookie form, or the veteran form if you have sold before. You can pick a lane or say you are not sure yet." },
  { title: "Call", body: "Someone from the team will reach out and see if you are a good fit. The first call is 30 minutes. Want to talk sooner? Book a time, or DM SUMMIT on @trntyhq." },
  { title: "Paperwork", body: "If you move forward, you will complete paperwork with the team before you start." },
  { title: "Training", body: "Training and support start from day one. If you choose life insurance, a manager will walk you through the licensing step." },
];

const WHO = [
  "Competitive athletes or former athletes",
  "People who hate the idea of a normal 9-5",
  "Anyone who wants a real sales skill",
  "College students who will run a full summer",
  "People who want real sales experience",
];

const FAQ: { q: string; a: React.ReactNode }[] = [
  { q: "What is the work?", a: "Summit Trinity trains and fields sales reps. Reps work an assigned area and sell to residents. The main season runs through August. Fiber internet also runs in the winter. Life insurance is its own lane and requires a state license." },
  { q: "Do I need experience?", a: "No experience is required on the rookie path. Sold before? Request a veteran seat." },
  { q: "Do I have to know which lane I want?", a: "No. Pick the lane that sounds closest, or request a seat and say you are not sure yet. We will help you decide." },
  { q: "When can I start?", a: "Starts run May through June, and late-May college starts are welcome. The main pest season runs through August. Fiber internet is the winter product and sells year-round." },
  { q: "What happens after I request a seat?", a: "Someone from the team will reach out and see if you are a good fit. Want to talk sooner? Book a time, or DM SUMMIT on @trntyhq." },
  { q: "What if I want to sell life insurance?", a: "Life insurance requires a state license to sell. Leave your details and a manager will walk you through the licensing step." },
  {
    q: "I am a parent. Where are the facts?",
    a: (
      <>
        Read <Link to="/parents" className={linkCls} style={{ color: ORANGE }}>Information for parents</Link>. You can also book a time or DM SUMMIT on @trntyhq.
      </>
    ),
  },
];

const StartLanding = () => {
  useEffect(() => {
    setPageMeta({
      title: "Summit Trinity | One team. Three lanes.",
      description:
        "Summit Trinity is the sales organization run by Mathew. Pest control, fiber internet, and life insurance. Request a seat. Starts run May through June.",
      path: "/start",
    });
  }, []);

  return (
    <div className="gold-world min-h-screen bg-background">
      {/* 1. Hero */}
      <section className="px-6 py-16 text-center md:py-24">
        <div className="mx-auto max-w-3xl">
          <p className="mb-4 text-sm font-bold uppercase tracking-widest" style={{ color: ORANGE }}>Summit Trinity</p>
          <h1 className="mb-6 text-4xl font-black tracking-tight text-foreground md:text-6xl">
            <span className="block">One team.</span>
            <span className="block" style={{ color: ORANGE }}>Three lanes.</span>
          </h1>
          <p className="mx-auto mb-8 max-w-2xl text-lg text-muted-foreground">
            Summit Trinity is the sales organization run by Mathew. Pest control in the summer season, fiber internet in the winter, and life insurance as its own lane. Request a seat, get on a call, and we will help you find the one that fits you.
          </p>
          <Ctas />
          <p className="mt-4 text-sm text-muted-foreground">Starts run May through June. Late-May college starts welcome.</p>
        </div>
      </section>

      {/* 2. Summer */}
      <SummerSection />

      {/* 3. Pick your lane */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-4 text-3xl font-black text-foreground">Pick your lane</h2>
          <p className="mb-8 max-w-3xl text-muted-foreground">
            Pest control. Fiber internet. Life insurance. One team. Sell any of them, year round, and find the one that fits you. Start with the lane that sounds like you, or request a seat and tell us you are not sure yet.
          </p>
          <div className="grid gap-4 md:grid-cols-3">
            {LANES.map((l) => (
              <div key={l.tag} className="flex flex-col rounded-2xl border border-border bg-card p-6">
                <p className="mb-2 text-xs font-bold uppercase tracking-widest" style={{ color: ORANGE }}>{l.tag}</p>
                <h3 className="mb-2 text-xl font-bold text-foreground">{l.name}</h3>
                <p className="mb-2 text-foreground">{l.line}</p>
                <p className="mb-6 text-sm text-muted-foreground">{l.detail}</p>
                <Link
                  to={l.to}
                  className={`mt-auto inline-flex min-h-11 items-center justify-center rounded-xl px-5 font-bold text-[#0A0A0F] ${focusRing}`}
                  style={{ backgroundColor: ORANGE }}
                >
                  Request a seat
                </Link>
              </div>
            ))}
          </div>
          <p className="mt-8 text-muted-foreground">
            Not sure yet? <Link to="/apply" className={linkCls} style={{ color: ORANGE }}>Request a seat</Link> and say so, or{" "}
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className={linkCls} style={{ color: ORANGE }}>DM SUMMIT on @trntyhq</a>{" "}
            and we will help you decide. Sold before? <Link to="/apply/veteran" className={linkCls} style={{ color: ORANGE }}>Request a veteran seat</Link>.
          </p>
        </div>
      </section>

      {/* 4. How it works */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-4 text-3xl font-black text-foreground">How it works</h2>
          <p className="mb-8 max-w-3xl text-muted-foreground">
            Requests take a few minutes. After you request a seat, someone from the team will reach out and see if you are a good fit.
          </p>
          <ol className="grid gap-4 md:grid-cols-2">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-border bg-card p-6">
                <p className="mb-1 text-sm font-bold tabular-nums" style={{ color: ORANGE }}>{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mb-2 text-lg font-bold text-foreground">{s.title}</h3>
                <p className="text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 5. Who it's for */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-4 text-3xl font-black text-foreground">Who it's for</h2>
          <p className="mb-6 text-foreground">This is not an hourly job. No experience is required on the rookie path.</p>
          <ul className="mb-6 space-y-3">
            {WHO.map((w) => (
              <li key={w} className="flex gap-3 text-muted-foreground">
                <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: ORANGE }} />
                {w}
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground">This is hard work. If you want something that asks very little of you, this is probably not it.</p>
        </div>
      </section>

      {/* 6. Questions */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-6 text-3xl font-black text-foreground">Questions</h2>
          <div className="space-y-3">
            {FAQ.map((f) => (
              <details key={f.q} className="rounded-2xl border border-border bg-card p-5">
                <summary className={`min-h-11 cursor-pointer rounded font-semibold text-foreground ${focusRing}`}>{f.q}</summary>
                <p className="mt-3 text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Close band */}
      <section className="border-t border-border px-6 py-16 text-center">
        <div className="mx-auto max-w-3xl">
          <p className="mb-8 text-xl font-bold text-foreground">
            If this sounds like you, request a seat. Or book a time, or DM SUMMIT on @trntyhq.
          </p>
          <Ctas />
        </div>
      </section>

      {/* 8. Footer */}
      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-6 text-center">
          <Wordmark variant="compact" height={32} />
          <p className="text-sm text-muted-foreground">
            Summit Trinity is the recruiting site for Trinity Marketing LLC, based in Phoenix. Run by Mathew Joyce.
          </p>
          <div className="flex flex-wrap justify-center gap-x-6">
            <Link to="/parents" className={footLink}>Information for parents</Link>
            <Link to="/privacy" className={footLink}>Privacy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default StartLanding;
