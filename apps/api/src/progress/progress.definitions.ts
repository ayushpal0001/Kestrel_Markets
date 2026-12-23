export type AchievementMetric =
  | "tradesSettled"
  | "tradesWon"
  | "casinoRounds"
  | "casinoWins"
  | "manualCashouts"
  | "sportsBets"
  | "sportsWins"
  | "checkIns"
  | "streakDays"
  | "daysRewarded"
  | "allProducts";

export type AchievementDef = {
  id: string;
  title: string;
  description: string;
  metric: AchievementMetric;
  target: number;
  xp: number;
};

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first-trade", title: "First blood", description: "Settle your first trade.", metric: "tradesSettled", target: 1, xp: 50 },
  { id: "trader-10", title: "Decimal regular", description: "Settle 10 trades.", metric: "tradesSettled", target: 10, xp: 75 },
  { id: "trader-50", title: "Market veteran", description: "Settle 50 trades.", metric: "tradesSettled", target: 50, xp: 150 },
  { id: "first-casino", title: "First fall", description: "Play a casino round.", metric: "casinoRounds", target: 1, xp: 50 },
  { id: "casino-25", title: "Crash enthusiast", description: "Play 25 casino rounds.", metric: "casinoRounds", target: 25, xp: 150 },
  { id: "first-casino-win", title: "Lucky bounce", description: "Win a casino round.", metric: "casinoWins", target: 1, xp: 75 },
  { id: "cashout-5", title: "Cash-out specialist", description: "Manually cash out 5 Crash rounds.", metric: "manualCashouts", target: 5, xp: 100 },
  { id: "first-sports", title: "Line judge", description: "Place your first sports bet.", metric: "sportsBets", target: 1, xp: 50 },
  { id: "sports-10", title: "Parlay regular", description: "Place 10 sports bets.", metric: "sportsBets", target: 10, xp: 150 },
  { id: "streak-3", title: "On a roll", description: "Keep a 3-day streak.", metric: "streakDays", target: 3, xp: 75 },
  { id: "streak-7", title: "Week streak", description: "Keep a 7-day streak.", metric: "streakDays", target: 7, xp: 150 },
  { id: "streak-30", title: "Monthly regular", description: "Keep a 30-day streak.", metric: "streakDays", target: 30, xp: 500 },
  { id: "daily-7", title: "Week warrior", description: "Claim rewards on 7 different days.", metric: "daysRewarded", target: 7, xp: 200 },
  {
    id: "all-products",
    title: "Full send",
    description: "Settle a trade, play a casino round, and place a sports bet.",
    metric: "allProducts",
    target: 3,
    xp: 150,
  },
];

export type DailyMetric = "tradesOpened" | "casinoRounds" | "sportsBets";

export type DailyGoalDef = {
  id: string;
  title: string;
  description: string;
  metric: DailyMetric;
  target: number;
  xp: number;
};

export const DAILY_GOALS: DailyGoalDef[] = [
  { id: "trade-day", title: "Open 2 trades", description: "Place two Up/Down trades today.", metric: "tradesOpened", target: 2, xp: 50 },
  { id: "casino-day", title: "Play 3 rounds", description: "Play three casino rounds today.", metric: "casinoRounds", target: 3, xp: 50 },
  { id: "sports-day", title: "Place 2 bets", description: "Place two sports bets today.", metric: "sportsBets", target: 2, xp: 50 },
];

/** Cumulative XP required to reach a level: 0, 100, 300, 600, ... */
export function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

/** XP needed to go from `level` to the next one. */
export function xpForNext(level: number): number {
  return 100 * level;
}

export function levelFromXp(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level += 1;
  return level;
}