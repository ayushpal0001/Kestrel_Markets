import type { Metadata } from "next";
import { EducationHub } from "@/components/education/education-hub";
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
      <EducationHub />
    </ContentPage>
  );
}