import type { Metadata } from "next";
import { EducationHub } from "@/components/education/education-hub";
import { Art } from "@/components/ui/art";
import { ContentPage } from "@/components/content/content-page";

export const metadata: Metadata = {
  title: "Education hub",
  description: "Articles, video lessons and a glossary for learning short-term trading mechanics.",
};

export default function EducationPage() {
  return (
    <ContentPage
      locale="en"
      eyebrow="Learn"
      title="Education hub"
      intro="Practical explanations of payouts, charts, risk and settlement. Everything is written for beginners and labelled as educational, not advice."
    >
      <div className="relative overflow-hidden rounded-3xl border border-line bg-panel p-6 sm:p-10">
        <div className="grid items-center gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">Learn by doing</p>
            <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Tiny lessons, quick quizzes, clear explanations.
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Start with the six-question quiz, then search articles and glossary terms. Every answer includes why, so you
              can retry and improve.
            </p>
            <div className="flex flex-wrap gap-2">
              {["6-question quiz", "Searchable library", "No money at stake"].map((label) => (
                <span key={label} className="rounded-full border border-line bg-panel2 px-3 py-1.5 text-[11px] font-medium text-muted">
                  {label}
                </span>
              ))}
            </div>
          </div>
          <Art
            src="learn-illustration.svg"
            alt="An owl reading a book with a glowing lightbulb"
            className="rounded-2xl border border-line shadow-card animate-float-slow"
            eager
          />
        </div>
      </div>

      <EducationHub />
    </ContentPage>
  );
}