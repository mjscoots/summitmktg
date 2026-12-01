import SeasonCountdown from "@/components/SeasonCountdown";
import ReelsStrip from "@/components/recruiting/ReelsStrip";

// Reusable summer block for public recruiting pages: the days-to-summer
// countdown, the reels strip (hidden until real reel links exist), then the
// Instagram CTA. A future /start page can drop this in as one component.
const SummerSection = () => {
  return (
    <section className="bg-background">
      <SeasonCountdown />
      <ReelsStrip />

      <div className="px-6 pb-16">
        <div className="mx-auto max-w-4xl text-center">
          <p className="text-sm text-muted-foreground">Questions first? Message us.</p>
          <a
            href="https://instagram.com/trntyhq"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex min-h-12 items-center justify-center rounded-full bg-[#FF6A00] px-7 text-base font-bold text-[#0A0A0F] outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            DM SUMMIT on @trntyhq
          </a>
        </div>
      </div>
    </section>
  );
};

export default SummerSection;
