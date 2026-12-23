export type ProgressTotals = {
  tradesSettled: number;
  tradesWon: number;
  casinoRounds: number;
  casinoWins: number;
  manualCashouts: number;
  sportsBets: number;
  sportsWins: number;
  checkIns: number;
  daysRewarded: number;
};

export type ProgressAchievement = {
  id: string;
  title: string;
  description: string;
  metric: string;
  target: number;
  xp: number;
  progress: number;
  unlocked: boolean;
  unlockedAt: string | null;
};

export type ProgressDailyGoal = {
  id: string;
  title: string;
  description: string;
  metric: string;
  target: number;
  xp: number;
  progress: number;
  claimed: boolean;
};

export type ProgressEvent = {
  key: string;
  xp: number;
  kind: string;
  createdAt: string;
  label?: string;
  description?: string;
};

export type Progress = {
  level: number;
  xp: number;
  xpForNext: number;
  xpProgress: number;
  levelPercent: number;
  streakDays: number;
  today: string;
  checkedInToday: boolean;
  totals: ProgressTotals;
  achievements: ProgressAchievement[];
  dailyGoals: ProgressDailyGoal[];
  recent: ProgressEvent[];
};

const KIND_LABELS: Record<string, string> = {
  checkin: "Daily check-in",
  achievement: "Achievement unlocked",
  "daily-goal": "Daily goal complete",
  "open:trade": "Trade opened",
  "settle:trade": "Trade settled",
  "open:casino": "Casino round started",
  "settle:casino": "Casino round settled",
  "open:sports": "Sports bet placed",
  "settle:sports": "Sports bet settled",
};

export function describeProgressEvent(event: ProgressEvent): string {
  if (event.label) return event.label;
  if (event.description) return event.description;
  return KIND_LABELS[event.kind] ?? event.kind.replace(/[_:]/g, " ");
}