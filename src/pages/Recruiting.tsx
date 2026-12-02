import { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Mountain, Users, Trophy, CheckCircle } from "lucide-react";
import { Wordmark } from "@/components/brand/Wordmark";
import { RecruitingProof } from "@/components/recruiting/RecruitingProof";
import { RecruitingContentPack } from "@/components/recruiting/RecruitingContentPack";
import { LiveCounters } from "@/components/recruiting/LiveCounters";
import LeadFormSlot from "@/components/recruiting/LeadFormSlot";
import SummerSection from "@/components/recruiting/SummerSection";
import { PublicContactActions, usePublicSchedulingUrl } from "@/components/recruiting/PublicContactActions";

import { setPageMeta } from "@/lib/pageMeta";

const Recruiting = () => {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const bookingUrl = usePublicSchedulingUrl();

  useEffect(() => {
    if (hash === "#apply") {
      requestAnimationFrame(() => {
        document.getElementById("apply")?.scrollIntoView({ behavior: "instant", block: "start" });
      });
    }
  }, [hash]);

  useEffect(() => {
    setPageMeta({
      title: "Request a seat | Summit Trinity",
      description:
        "Request a seat with Summit Trinity for summer 2027. A sales organization in pest control. Roster closes once seats fill.",
      path: "/recruiting",
    });
  }, []);

  const whoWeAreLookingFor = [
    "Competitive athletes or former athletes",
    "People who hate the idea of a normal 9-5",
    "Anyone who wants a real sales skill",
    "College students who will run a full summer",
    "People who want real sales experience",
  ];

  const handleApplyClick = (path: string) => {
    // Navigate and ensure scroll to top
    navigate(path);
    window.scrollTo(0, 0);
  };


  return (
    <div className="gold-world min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative py-20 md:py-32 overflow-hidden">
        {/* Background effects */}
        <div className="absolute inset-0 bg-primary/5" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
        
        <div className="relative max-w-4xl mx-auto px-6 text-center">
          <div className="mb-8">
            <Wordmark variant="stacked" height={150} className="mx-auto h-auto w-64 md:w-80" />
          </div>
          
          <h1 className="text-4xl md:text-6xl font-black text-foreground mb-6 tracking-tight">
            Not for everyone.
          </h1>
          
          <p className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto">
            If you want a seat for summer 2027, request one. Roster closes once seats fill.
          </p>

          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <a
              href="#apply"
              className="btn-primary text-lg px-8 py-4"
            >
              Start Your Application
              <ArrowRight className="w-5 h-5 ml-2" />
            </a>
          </div>
          <div className="mt-4">
            <PublicContactActions bookingUrl={bookingUrl} />
          </div>

          <div className="mt-10">
            <LiveCounters />
          </div>
        </div>
      </section>

      <SummerSection />

      <RecruitingProof />
      <RecruitingContentPack />



      <section className="py-20 bg-secondary/30">
        <div className="max-w-4xl mx-auto px-6">
          <h2 className="text-center text-3xl md:text-4xl font-black text-foreground mb-6 tracking-wide">What this is</h2>
          <div className="space-y-4 text-muted-foreground">
            <p>Summit Trinity is a sales organization run by Mathew. You work in the field, you learn a real sales skill, and you compete with your team. This is not an hourly job.</p>
            <p>The main season is pest control, from May through August. Starts run May through June, and late-May college starts are welcome.</p>
          </div>
        </div>
      </section>

      {/* Who it's for */}
      <section className="py-20">
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-black text-foreground mb-4 tracking-wide">
              Who it's for
            </h2>
          </div>
          
          <div className="card-elevated p-8">
            <ul className="space-y-4">
              {whoWeAreLookingFor.map((item, index) => (
                <li key={index} className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-primary flex-shrink-0" />
                  <span className="text-foreground">{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-6 text-muted-foreground">This is hard work. If you want something that asks very little of you, this is probably not it.</p>
        </div>
      </section>

      <section id="industries" className="public-section px-5 py-16 text-center md:px-8 md:py-24" data-reveal>
        <div className="mx-auto max-w-5xl">
          <h2 className="section-title text-foreground"><span className="reveal-clip"><span>Pest control.</span></span></h2>
          <p className="mx-auto mt-5 max-w-[60ch] text-text-secondary">
            The main season. Homes and businesses. Request a seat and we will train you.
          </p>
          <div className="reveal-cards mx-auto mt-10 grid max-w-md gap-6">
            <Link to="/industries/pest" className="public-door block min-h-44 rounded-xl bg-card p-6">
              <h3 className="text-2xl font-extrabold text-foreground"><span className="door-lane">Pest control</span></h3>
              <p className="mt-4 text-text-secondary">Homes and businesses</p>
            </Link>
          </div>
        </div>
      </section>

      {/* Two Paths Section - Now includes Apply page content */}

      <section id="apply" className="py-20 bg-secondary/30 scroll-mt-20">
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-12">
            <div className="flex items-center justify-center gap-2 mb-4">
              <Mountain className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-3xl md:text-5xl font-black text-foreground mb-4 tracking-tight">
              Choose Your Path
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Select the application that best matches your experience level.
              Each path is designed to set you up for success.
            </p>
            <p className="text-xs text-muted-foreground max-w-xl mx-auto mt-3">
              Pest is the main season.
            </p>

          </div>
          
          <div className="grid md:grid-cols-2 gap-8">
            {/* Rookie Path */}
            <button
              onClick={() => handleApplyClick("/apply/rookie")}
              className="card-elevated p-8 text-left hover:border-accent/50 transition-all group cursor-pointer"
            >
              <div className="w-16 h-16 rounded-xl bg-accent/10 flex items-center justify-center mb-6 group-hover:bg-accent/20 transition-colors">
                <Users className="w-8 h-8 text-accent" />
              </div>
              
              <h3 className="text-2xl font-black text-foreground mb-2 tracking-wide">
                Rookie
              </h3>
              
              <p className="text-muted-foreground mb-6">
                No experience needed. Request a seat and we will train you.
              </p>

              
              <ul className="space-y-2 text-sm text-muted-foreground mb-6">
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-accent" />
                  Full training & mentorship
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-accent" />
                  Proven scripts & systems
                </li>
              </ul>
              
              <div className="flex items-center text-accent font-bold uppercase tracking-wide group-hover:translate-x-1 transition-transform">
                Apply as Rookie
                <svg className="w-4 h-4 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </button>

            {/* Veteran Path */}
            <button
              onClick={() => handleApplyClick("/apply/veteran")}
              className="card-elevated p-8 text-left hover:border-primary/50 transition-all group cursor-pointer"
            >
              <div className="w-16 h-16 rounded-xl bg-primary/10 flex items-center justify-center mb-6 group-hover:bg-primary/20 transition-colors">
                <Trophy className="w-8 h-8 text-primary" />
              </div>
              
              <h3 className="text-2xl font-black text-foreground mb-2 tracking-wide">
                Veteran
              </h3>
              
              <p className="text-muted-foreground mb-6">
                Already sold a season. Request a veteran seat.
              </p>
              
              <ul className="space-y-2 text-sm text-muted-foreground mb-6">
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Veteran track from day one
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Build and lead your own team
                </li>

              </ul>
              
              <div className="flex items-center text-primary font-bold uppercase tracking-wide group-hover:translate-x-1 transition-transform">
                Apply as Veteran
                <svg className="w-4 h-4 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </button>
          </div>

          {/* Help Text */}
          <div className="mt-12 text-center">
            <PublicContactActions bookingUrl={bookingUrl} showDm={false} />
            <p className="text-sm text-muted-foreground">
              Not sure which path is right for you?{" "}
              <a
                href="https://instagram.com/trntyhq"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center text-primary hover:underline"
              >
                DM SUMMIT on @trntyhq
              </a>{" "}
              and we'll help you decide.
            </p>
          </div>

          <LeadFormSlot placement="public" />
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <Mountain className="w-12 h-12 text-primary mx-auto mb-6" />
          <h2 className="text-3xl md:text-4xl font-black text-foreground mb-4 tracking-wide">
            Not for everyone.
          </h2>
          <p className="text-muted-foreground mb-8">
            If you want a seat for summer 2027, request one. Roster closes once seats fill.
          </p>
          <a
            href="#apply"
            className="btn-primary text-lg px-10 py-4 inline-flex items-center"
          >
            Start Your Application
            <ArrowRight className="w-5 h-5 ml-2" />
          </a>
          <div className="mt-4">
            <PublicContactActions bookingUrl={bookingUrl} />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Wordmark variant="compact" height={32} />
              <span className="text-sm text-muted-foreground">© 2026</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1">
              <a
                href="https://instagram.com/trntyhq"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm text-muted-foreground transition-colors hover:text-primary"
              >
                DM SUMMIT on @trntyhq
              </a>
              <button
                onClick={() => handleApplyClick("/parents")}
                className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm text-muted-foreground transition-colors hover:text-primary"
              >
                Information for parents
              </button>
              <button
                onClick={() => navigate("/login")}
                className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm text-muted-foreground transition-colors hover:text-primary"
              >
                Member Login
              </button>
              <Link
                to="/privacy"
                className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm text-muted-foreground transition-colors hover:text-primary"
              >
                Privacy
              </Link>
              <Link
                to="/terms"
                className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm text-muted-foreground transition-colors hover:text-primary"
              >
                Terms
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Recruiting;
