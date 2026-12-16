import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Play, Target } from "lucide-react";
import ApplyFlow from "@/components/apply/ApplyFlow";
import LeadFormSlot from "@/components/recruiting/LeadFormSlot";
import { setPageMeta } from "@/lib/pageMeta";

const VetApplication = () => {
  const navigate = useNavigate();
  const [playFounderVideo, setPlayFounderVideo] = useState(false);

  useEffect(() => {
    setPageMeta({
      title: "Request a veteran seat | Summit Trinity",
      description:
        "Already sold a season? Request a veteran seat with Summit Trinity and talk with Mathew's team.",
      path: "/apply/veteran",
    });
  }, []);

  // #1240: unverified "Systems for Vets" claim removed Dec 4 2026 (held for Mathew).
  const summitUpside = [
    {
      icon: Target,
      title: "Training",
      description:
        "Direct training from Mathew and the team's leaders, on the doors and in hiring.",
    },
  ];

  return (
    <div className="gold-world min-h-screen bg-background">
      {/* Audit 2026-12-04 - page Back bar hidden: the form card has its own back arrow and the header logo goes home. */}
      {false && (
      <div className="border-b border-border">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <button
            onClick={() => navigate("/")}
            className="-ml-2 inline-flex min-h-11 items-center rounded-xl px-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </button>
        </div>
      </div>
      )}

      <main className="mx-auto max-w-4xl px-0 pb-16 sm:px-6">
        <h1 className="px-5 pt-5 text-center text-3xl font-black text-foreground sm:px-0">Request a veteran seat</h1>
        <p className="px-5 pt-2 text-center text-sm text-text-secondary sm:px-0">
          Two quick steps, for people who have already sold a season. If you have not, request a seat on the{' '}
          <Link to="/apply/rookie" className="font-semibold text-primary underline-offset-4 hover:underline">rookie form</Link>.
        </p>
        <ApplyFlow kind="vet" />

        <div className="px-6 sm:px-0">
          <LeadFormSlot placement="public" />
        </div>

        <div className="mb-16 px-6 sm:px-0">
          <h2 className="mb-6 text-center text-2xl font-extrabold tracking-tight text-foreground">
            What you get here
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            {summitUpside.map((item) => (
              <div key={item.title} className="flex flex-col gap-2 rounded-lg bg-secondary/50 p-4">
                <div className="flex items-center gap-3">
                  <item.icon className="h-5 w-5 flex-shrink-0 text-primary" />
                  <span className="font-medium text-foreground">{item.title}</span>
                </div>
                <p className="text-xs text-muted-foreground">{item.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 sm:px-0">
          <div className="mb-6">
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground">From the founders</h2>
          </div>
          <div className="card-elevated p-6 md:p-8">
            <div className="relative aspect-video overflow-hidden rounded-lg bg-muted">
              {playFounderVideo ? (
                <iframe
                  src="https://www.youtube-nocookie.com/embed/TTQe2NKXHYQ?autoplay=1"
                  title="Hear From One Of Our Founders"
                  className="absolute inset-0 h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setPlayFounderVideo(true)}
                  className="group absolute inset-0 flex h-full w-full items-center justify-center"
                  aria-label="Play Hear From One Of Our Founders"
                >
                  <img
                    src="https://i.ytimg.com/vi/TTQe2NKXHYQ/hqdefault.jpg"
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <span className="absolute inset-0 bg-background/30 transition-colors group-hover:bg-background/20" />
                  <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-background/90 text-foreground shadow-lg transition-transform group-hover:scale-105">
                    <Play className="ml-1 h-7 w-7 fill-current" />
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default VetApplication;
