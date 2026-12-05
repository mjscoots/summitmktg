import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Target, Users, Calendar, FileText } from "lucide-react";
import ApplyFlow from "@/components/apply/ApplyFlow";
import LeadFormSlot from "@/components/recruiting/LeadFormSlot";
import { setPageMeta } from "@/lib/pageMeta";

const RookieApplication = () => {
  const navigate = useNavigate();

  useEffect(() => {
    setPageMeta({
      title: "Request a seat | Summit Trinity",
      description:
        "Request a seat with Summit Trinity. A short form, then a call with the team. Starts run May through June.",
      path: "/apply/rookie",
    });
  }, []);

  const whyDifferent = [
    { icon: Calendar, text: "Starts run May through June. Late-May college starts welcome." },
    { icon: Target, text: "Training from day one" },
    { icon: FileText, text: "A simple, repeatable schedule" },
    { icon: Users, text: "A team that competes" },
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
        <h1 className="px-5 pt-5 text-center text-3xl font-black text-foreground sm:px-0">Request a seat</h1>
        <p className="px-5 pt-2 text-center text-sm text-text-secondary sm:px-0">
          Two quick steps. No experience needed. Sold before?{" "}
          <Link to="/apply/veteran" className="py-3 font-semibold text-primary underline-offset-4 hover:underline">
            Request a veteran seat
          </Link>
        </p>

        <ApplyFlow kind="rookie" />

        <div className="px-6 sm:px-0">
          <LeadFormSlot placement="public" />
        </div>

        <div className="px-6 sm:px-0">
          <h2 className="mb-6 text-center text-2xl font-extrabold tracking-tight text-foreground">
            What the job is
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            {whyDifferent.map((item) => (
              <div key={item.text} className="flex items-center gap-3 rounded-lg bg-secondary/50 p-4">
                <item.icon className="h-5 w-5 flex-shrink-0 text-primary" />
                <span className="font-medium text-foreground">{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default RookieApplication;
