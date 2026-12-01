export type ReelLink = { title: string; url: string; thumbnail?: string };

// Add real @trntyhq reels here (title and https://instagram.com/... url). Leave empty and the strip stays hidden. Real posts only, no invented titles.
export const REEL_LINKS: ReelLink[] = [];

const isInstagramReel = (url: string) =>
  url.startsWith("https://instagram.com/") || url.startsWith("https://www.instagram.com/");

const ReelsStrip = () => {
  const reels = REEL_LINKS.filter((reel) => isInstagramReel(reel.url));

  // Nothing real to show: render nothing at all, not even a heading.
  if (reels.length === 0) return null;

  return (
    <section className="px-6 py-16 bg-background">
      <div className="mx-auto max-w-4xl">
        <h2 className="text-2xl md:text-3xl font-black text-foreground tracking-wide mb-8 text-center">
          From @trntyhq
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reels.map((reel) => (
            <article key={reel.url} className="card-elevated overflow-hidden">
              {reel.thumbnail ? (
                <img
                  src={reel.thumbnail}
                  alt={reel.title}
                  className="aspect-[9/16] w-full object-cover"
                />
              ) : null}
              <div className="p-4">
                <p className="text-sm font-semibold text-foreground">{reel.title}</p>
                <a
                  href={reel.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex text-sm font-bold text-primary underline underline-offset-4"
                >
                  Watch on Instagram
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ReelsStrip;
