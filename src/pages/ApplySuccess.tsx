import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, Loader2 } from "lucide-react";
import { Wordmark } from "@/components/brand/Wordmark";
import { setPageMeta } from "@/lib/pageMeta";
import { SCHEDULING_FALLBACK, loadSchedulingUrl } from "@/lib/scheduling";
import { PublicContactActions } from "@/components/recruiting/PublicContactActions";

const LANE_NEXT_STEPS = {
  Pest: {
    text: "Pest is the main season. Commission is paid on every serviced account, not by the hour. Earnings depend on what you sell. There is no guaranteed income.",
    label: "About pest control",
    path: "/industries/pest",
  },
  Fiber: {
    text: "Trinity also runs fiber internet in the winter.",
    label: "Fiber internet",
    path: "/industries/fiber",
  },
  Life: {
    text: "Life insurance. One of our three industries, alongside pest control and fiber internet. Requires a state license to sell. Leave your details and a manager will walk you through the licensing step.",
    label: "Life insurance",
    path: "/industries/life",
  },
};

const ApplySuccess = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const wantsCall = params.get("call") === "1";
  const vertical = params.get("vertical");
  const nextStep = vertical === "Pest" || vertical === "Fiber" || vertical === "Life"
    ? LANE_NEXT_STEPS[vertical]
    : null;
  const [schedulingUrl, setSchedulingUrl] = useState<string | null>(null);
  const [loadingCall, setLoadingCall] = useState(wantsCall);

  useEffect(() => {
    setPageMeta({
      title: "Application received - Trinity Sales",
      description: "Your application has been received. Trinity will be in touch.",
      path: "/apply/success",
    });
  }, []);

  useEffect(() => {
    let active = true;
    // Pass 230 - the scheduler opens from this page as a plain link, so no
    // pop up is ever blocked. A failed lookup still yields the known URL.
    loadSchedulingUrl()
      .then((url) => {
        if (active) setSchedulingUrl(url || SCHEDULING_FALLBACK);
      })
      .finally(() => {
        if (active) setLoadingCall(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="gold-world relative flex min-h-screen items-center justify-center bg-background px-5">
      <div className="relative z-10 mx-auto max-w-md text-center">
        <Wordmark variant="hero" height={100} className="mx-auto !h-auto w-full max-w-[280px]" />
        <div className="mx-auto mt-8 flex h-12 w-12 items-center justify-center rounded-full border border-border-strong">
          <Check className="h-5 w-5 text-foreground" />
        </div>
        <h1 className="mt-6 text-2xl font-extrabold tracking-tight text-foreground">
          Application received
        </h1>
        <p className="mt-3 text-text-secondary">
          Someone from the team will reach out and see if you are a good fit.
        </p>
        {nextStep && (
          <section className="mt-6 space-y-3">
            <p className="text-sm text-text-secondary">{nextStep.text}</p>
            <Link to={nextStep.path} className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-2">
              {nextStep.label}
            </Link>
            <PublicContactActions
              bookingUrl={schedulingUrl && /^https?:\/\//i.test(schedulingUrl) ? schedulingUrl : SCHEDULING_FALLBACK}
              showDm={false}
            />
          </section>
        )}
        {wantsCall && loadingCall && (
          <p className="mt-6 inline-flex items-center justify-center gap-2 text-sm font-semibold text-text-secondary">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading
          </p>
        )}
        {wantsCall && !loadingCall && (
          <a
            href="https://instagram.com/trntyhq"
            className="mt-6 flex min-h-14 w-full items-center justify-center rounded-xl bg-primary px-6 text-base font-bold text-primary-foreground transition-opacity hover:opacity-90"
          >
            DM SUMMIT on @trntyhq
          </a>
        )}
        {wantsCall && !loadingCall && !schedulingUrl && (
          <p className="mt-6 text-base font-semibold text-foreground">
            We will call you within 24 hours.
          </p>
        )}
        {!wantsCall && (
          <>
            <p className="mt-6 text-sm text-text-secondary">Want to talk sooner?</p>
            <a
              href="https://instagram.com/trntyhq"
              className="mt-3 flex min-h-14 w-full items-center justify-center rounded-xl bg-primary px-6 text-base font-bold text-primary-foreground transition-opacity hover:opacity-90"
            >
              DM SUMMIT on @trntyhq
            </a>
          </>
        )}
        {!loadingCall && schedulingUrl && /^https?:\/\//i.test(schedulingUrl) && (
          <a
            href={schedulingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex min-h-14 w-full items-center justify-center rounded-xl border border-border-strong px-6 text-base font-bold text-foreground transition-colors hover:border-foreground"
          >
            Book a time
          </a>
        )}
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            onClick={() => navigate("/")}
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border-strong px-6 text-sm font-semibold text-foreground transition-colors hover:border-foreground"
          >
            Back home
          </button>
          <a
            href="https://instagram.com/trntyhq"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border-strong px-6 text-sm font-semibold text-foreground transition-colors hover:border-foreground"
          >
            DM SUMMIT on @trntyhq
          </a>
        </div>
        <div className="mt-8">
          <Link
            to="/privacy"
            className="inline-flex min-h-11 items-center text-sm text-text-secondary underline underline-offset-2 hover:text-foreground"
          >
            Privacy Policy
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ApplySuccess;
