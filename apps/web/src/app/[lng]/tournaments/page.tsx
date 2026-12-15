import type { Metadata } from "next";
import { TournamentBoard } from "@/components/tournaments/tournament-board";
import { ContentPage } from "@/components/content/content-page";

export const metadata: Metadata = {
  title: "Tournaments",
  description: "Join simulated tournaments, view an anonymised leaderboard and learn the rules.",
};

export default function TournamentsPage() {
  return (
    <ContentPage
      locale="en"
      eyebrow="Competitions"
      title="Tournaments"
      intro="Practice under a time limit and a leaderboard. Prizes in this build are virtual, entry is free or simulated, and rules are explicit before you join."
    >
      <TournamentBoard />
    </ContentPage>
  );
}