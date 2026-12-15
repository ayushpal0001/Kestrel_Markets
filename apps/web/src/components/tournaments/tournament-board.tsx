"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Tournament = {
  id: string;
  name: string;
  asset: string;
  period: string;
  prize: string;
  entry: string;
  format: string;
  status: "Open" | "Upcoming" | "Live";
  rules: string;
};

const tournaments: Tournament[] = [
  {
    id: "speed-30s",
    name: "30-Second Sprint",
    asset: "EUR/USD",
    period: "Daily · 09:00–15:00 UTC",
    prize: "USD 2,500 virtual",
    entry: "No entry fee",
    format: "10 trades per entry",
    status: "Live",
    rules: "Place at least 10 trades with 30-second expiries. Rank by net virtual P/L.",
  },
  {
    id: "gold-5m",
    name: "Gold Weekly",
    asset: "GOLD/USD",
    period: "Weekly · Mon–Fri",
    prize: "USD 5,000 virtual",
    entry: "USD 25 virtual",
    format: "Top 3 by net P/L",
    status: "Upcoming",
    rules: "Join before Monday 09:00 UTC. A 5-minute expiry window applies.",
  },
  {
    id: "btc-ladder",
    name: "BTC Ladder",
    asset: "BTC/USD",
    period: "Monthly",
    prize: "USD 10,000 virtual",
    entry: "No entry fee",
    format: "Leaderboard over 30 days",
    status: "Upcoming",
    rules: "One entry per account. Trades must use 1-minute or 5-minute expiries.",
  },
];

const leaderboard = [
  ["Trader 1042", "EUR/USD", "+$842.10", "38 trades"],
  ["Trader 2217", "GOLD/USD", "+$618.45", "52 trades"],
  ["Trader 0873", "BTC/USD", "+$411.00", "29 trades"],
  ["Trader 3309", "US500", "+$296.75", "44 trades"],
  ["Trader 1911", "ETH/USD", "+$188.20", "31 trades"],
  ["Trader 2650", "XRP/USD", "+$96.40", "22 trades"],
];

export function TournamentBoard() {
  const [joined, setJoined] = useState<string[]>([]);

  function toggle(id: string) {
    setJoined((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="green">Simulation prizes</Badge>
        <Badge>Virtual funds only</Badge>
        <Badge variant="default">{joined.length} joined</Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {tournaments.map((tournament) => {
          const isJoined = joined.includes(tournament.id);
          return (
            <Card key={tournament.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={tournament.status === "Live" ? "green" : "blue"}>{tournament.status}</Badge>
                  <span className="text-[11px] text-muted">{tournament.asset}</span>
                </div>
                <CardTitle className="mt-2 text-base">{tournament.name}</CardTitle>
                <CardDescription>{tournament.period}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-bg/50 p-2">
                    <p className="text-[10px] uppercase tracking-wide text-muted">Prize pool</p>
                    <p className="mt-0.5 font-semibold text-up">{tournament.prize}</p>
                  </div>
                  <div className="rounded-lg bg-bg/50 p-2">
                    <p className="text-[10px] uppercase tracking-wide text-muted">Entry</p>
                    <p className="mt-0.5 font-medium text-ink">{tournament.entry}</p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-muted">{tournament.rules}</p>
                <Button variant={isJoined ? "secondary" : "primary"} className="mt-auto" onClick={() => toggle(tournament.id)}>
                  {isJoined ? "Joined (demo)" : "Join tournament"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Leaderboard (anonymised)</CardTitle>
          <CardDescription>Sample standings for the current cycle. Names are pseudonymised; this is not a real-money results table.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="pb-2 font-medium">Rank</th>
                  <th className="pb-2 font-medium">Trader</th>
                  <th className="pb-2 font-medium">Market</th>
                  <th className="pb-2 font-medium">Net virtual P/L</th>
                  <th className="pb-2 font-medium">Trades</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {leaderboard.map(([name, market, pnl, trades], index) => (
                  <tr key={name}>
                    <td className="py-2.5 tabular font-medium text-ink">{index + 1}</td>
                    <td className="py-2.5 text-ink">{name}</td>
                    <td className="py-2.5 text-muted">{market}</td>
                    <td className="py-2.5 tabular font-medium text-up">{pnl}</td>
                    <td className="py-2.5 text-muted">{trades}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11px] text-muted">Virtual prizes are simulated. No cash or real assets are awarded in this build.</p>
        </CardContent>
      </Card>
    </div>
  );
}