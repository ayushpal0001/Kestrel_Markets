export type AccountType = "DEMO" | "LIVE";

export interface Wallet {
  id: string;
  userId: string;
  accountType: AccountType;
  currency: string;
  balance: string;
  updatedAt: string;
}

export interface UserSettings {
  id: string;
  userId: string;
  locale: string;
  currency: string;
  theme: "dark" | "light";
  soundEnabled: boolean;
  oneClickTrade: boolean;
  confirmations: boolean;
  emailNotifications: boolean;
  pushNotifications: boolean;
  depositLimit: string | null;
  dailyLossLimit: string | null;
  sessionReminderMin: number | null;
  coolOffUntil: string | null;
  selfExclusionUntil: string | null;
  updatedAt: string;
}

export interface MfaStatus {
  id: string;
  type: string;
  confirmedAt: string | null;
}

export interface KycStatus {
  id: string;
  status: string;
  submittedAt: string;
  rejectionReason: string | null;
}

export interface User {
  id: string;
  email: string;
  name: string;
  country: string;
  locale: string;
  emailVerifiedAt: string | null;
  status: string;
  role: string;
  tier: "STANDARD" | "PRO" | "VIP";
  kycStatus: string;
  totalDeposits: string;
  createdAt: string;
  wallets: Wallet[];
  settings: UserSettings;
  mfa: MfaStatus | null;
  kycSubmission?: KycStatus | null;
}

export interface Session {
  id: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  revokedAt: string | null;
  userAgent: string | null;
  ip: string | null;
  mfaVerifiedAt: string | null;
  current: boolean;
}

export type ReferralRewardStatus = "PENDING" | "CREDITED" | "FAILED";

export interface ReferralReward {
  id: string;
  status: ReferralRewardStatus;
  amount: number;
  createdAt: string;
  rewardedAt: string | null;
  refereeRef: string;
}

export interface ReferralDashboard {
  code: string;
  rewardAmount: number;
  rewards: ReferralReward[];
  pendingCount: number;
  creditedCount: number;
  totalCredited: number;
}

export interface Asset {
  id: string;
  symbol: string;
  name: string;
  category: "FOREX" | "CRYPTO" | "COMMODITY" | "STOCK" | "INDEX";
  decimals: number;
  minStake: string;
  maxStake: string;
  payoutRate: number;
  status: string;
  isOtc: boolean;
  expiryOptions: number[];
}

export interface LedgerEntry {
  id: string;
  accountType: AccountType;
  type: string;
  amount: string;
  balanceAfter: string;
  currency: string;
  refType: string | null;
  refId: string | null;
  idempotencyKey: string;
  createdAt: string;
}

export interface WalletLedgerPosting {
  accountId: string;
  accountCode: string;
  currency: string;
  amountMicros: string;
  amount: number;
}

export interface WalletLedgerEntry {
  id: string;
  type: string;
  memo: string;
  createdAt: string;
  refType: string | null;
  refId: string | null;
  balanceAfter: string;
  postings: WalletLedgerPosting[];
}

export interface Trade {
  id: string;
  assetId: string;
  asset: { symbol: string; name: string; category: string };
  accountType: AccountType;
  direction: "UP" | "DOWN";
  stake: string;
  payoutRate: number;
  entryPrice: string;
  expiryAt: string;
  settledAt: string | null;
  outcome: "PENDING" | "WIN" | "LOSS" | "TIE";
  settlementPrice: string | null;
  payout: string;
  status: "OPEN" | "SETTLED";
  policy?: string;
  createdAt: string;
}

export interface Meta {
  appName: string;
  locales: string[];
  demoBalance: string;
  realMoneyEnabled: boolean;
  featureFlags: Record<string, boolean>;
  blockedCountries: { code: string; reason: string | null }[];
  supportEmail: string;
}

export interface ApiErrorBody {
  message: string | string[] | { message: string; issues: { path: string; message: string }[] } | undefined;
  statusCode?: number;
  issues?: { path: string; message: string }[];
}

export type MarketCategory = "CRYPTO" | "FOREX" | "COMMODITY" | "STOCK" | "INDEX" | "SPORTS" | "OTHER";
export type MarketStatus = "OPEN" | "CLOSED" | "RESOLVED" | "CANCELLED";
export type OrderSide = "BUY" | "SELL";
export type OrderType = "LIMIT" | "MARKET";
export type OrderStatus = "OPEN" | "PARTIALLY_FILLED" | "FILLED" | "CANCELLED";

export interface MarketOutcome {
  id: string;
  label: string;
  ordinal: number;
  price: number | null;
  lastPrice: number | null;
  bestBid: number | null;
  bestAsk: number | null;
  volume: string;
  openOrders: number;
}

export interface MarketBookLevel {
  price: number;
  amount: number;
}

export interface MarketBook {
  bids: MarketBookLevel[];
  asks: MarketBookLevel[];
}

export interface MarketTrade {
  id: string;
  price: number;
  amount: number;
  shares: number;
  outcomeId: string;
  outcomeLabel: string;
  side: OrderSide;
  yours: boolean;
  user: string;
  createdAt: string;
}

export interface MarketOrderFill {
  id: string;
  price: number;
  amount: number;
  shares: number;
  makerOrderId: string;
  outcomeId: string;
  createdAt: string;
}

export interface MarketOrder {
  id: string;
  marketId: string;
  marketSlug?: string;
  marketTitle?: string;
  outcomeId: string;
  outcomeLabel: string;
  side: OrderSide;
  type: OrderType;
  price: number | null;
  amount: number;
  filledAmount: number;
  sharesFilled: number;
  remainingAmount: number;
  status: OrderStatus;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
  fills?: MarketOrderFill[];
}

export interface MarketPosition {
  marketId: string;
  marketSlug?: string;
  marketTitle?: string;
  marketStatus?: MarketStatus;
  endTime?: string;
  outcomeId: string;
  outcomeLabel?: string;
  shares: number;
  netCost: number;
  value: number;
  unrealized: number;
  settled: boolean;
  payout: number;
}

export interface Market {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: MarketCategory;
  status: MarketStatus;
  endTime: string;
  resolvedOutcomeId: string | null;
  resolvedAt?: string | null;
  resolutionSource?: string | null;
  book: Record<string, MarketBook>;
  outcomes: MarketOutcome[];
  trades: MarketTrade[];
  myOrders: MarketOrder[];
  positions: MarketPosition[];
  volume: number;
}

export type CasinoGameId = "DICE" | "LIMBO" | "MINES" | "PLINKO" | "CRASH";

export interface CasinoRound {
  id: string;
  game: CasinoGameId;
  bet: number;
  payout: number;
  multiplier: number;
  won: boolean;
  result: Record<string, unknown>;
  clientSeed: string;
  nonce: number;
  serverSeedHash: string;
  serverSeed: string;
  createdAt: string;
  status?: "RUNNING" | "SETTLED";
  startedAt?: string;
  crashPoint?: number | null;
  autoCashout?: number | null;
  settledAt?: string | null;
  idempotent?: boolean;
}

export type TableKind = "SLOTS" | "LIVE";

export interface CasinoTable {
  id: string;
  slug: string;
  title: string;
  kind: TableKind;
  minBetCents: number;
  maxBetCents: number;
  rtp: number;
  isActive: boolean;
}

export interface TableRound {
  id: string;
  tableId: string;
  bet: number;
  payout: number;
  multiplier: number;
  won: boolean;
  result: Record<string, unknown> & { reels?: string[] };
  createdAt: string;
  idempotent?: boolean;
}

export interface FeedItem {
  id: string;
  kind: "game" | "table";
  game: string;
  tableSlug: string | null;
  tableTitle: string | null;
  bet: number;
  payout: number;
  multiplier: number;
  won: boolean;
  player: string;
  createdAt: string;
}

export interface ProvablyFairRound {
  id: string;
  game: string;
  serverSeed: string;
  clientSeed: string;
  nonce: number;
  serverSeedHash: string;
}

export interface ProvablyFair {
  algorithm: string;
  message: string;
  serverSeedHash: string | null;
  clientSeed: string;
  nonce: number;
  serverSeedRevealedWithRound: boolean;
  previousRound: ProvablyFairRound | null;
}

export interface SportSummary {
  id: string;
  code: string;
  name: string;
  leagueCount: number;
}

export interface SportsSelection {
  id: string;
  name: string;
  detail: string | null;
  odds: number;
  previousOdds: number | null;
  result: "WON" | "LOST" | "PUSH" | "VOID" | null;
}

export interface SportsMarket {
  id: string;
  kind: "MONEYLINE" | "HANDICAP" | "TOTAL";
  title: string;
  line: number | null;
  status: "OPEN" | "CLOSED" | "RESOLVED" | "CANCELLED";
  selections: SportsSelection[];
}

export interface SportsEvent {
  id: string;
  status: "SCHEDULED" | "IN_PROGRESS" | "FINISHED" | "ABANDONED" | "CANCELLED";
  startTime: string;
  durationMinutes: number;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  finishedAt: string | null;
  resultNote: string | null;
  league: {
    id: string;
    code: string;
    name: string;
    sport: { id: string; code: string; name: string };
  };
  markets: SportsMarket[];
}

export interface SportsBetSelection {
  id: string;
  selectionId: string;
  name: string;
  detail: string | null;
  odds: number;
  result: "WON" | "LOST" | "PUSH" | "VOID" | null;
  marketId: string;
  marketKind: string;
  marketTitle: string;
  marketLine: number | null;
  eventId: string;
  eventName: string;
  homeTeam: string;
  awayTeam: string;
  startTime: string;
  eventStatus: string;
  homeScore: number;
  awayScore: number;
  league: {
    id: string;
    code: string;
    name: string;
    sport: { id: string; code: string; name: string };
  };
}

export interface SportsBet {
  id: string;
  stake: number;
  totalOdds: number;
  potentialPayout: number;
  status: "OPEN" | "SETTLED" | "CASHED_OUT" | "VOID";
  result: "PENDING" | "WON" | "LOST" | "PUSH" | "VOID";
  payout: number;
  effectiveOdds: number | null;
  cashOutAmount: number | null;
  cashOutAt: string | null;
  placedAt: string;
  settledAt: string | null;
  selections: SportsBetSelection[];
}

export type ChatSender = {
  id: string;
  name: string;
  initials: string;
};

export type ChatMessage = {
  id: string;
  seq: number;
  body: string;
  createdAt: string;
  mine: boolean;
  sender: ChatSender;
};

export type ChatRoom = {
  slug: string;
  name: string;
  description: string | null;
  tone: string;
  messageCount: number;
  lastMessage: ChatMessage | null;
  unread: number;
};

export type ChatRoomsResponse = { rooms: ChatRoom[] };

export type ChatMessagesResponse = {
  room: { slug: string; name: string; lastSeq: number; unread: number };
  messages: ChatMessage[];
  hasMore: boolean;
};

export type ChatReadResponse = { slug: string; lastReadSeq: number; unread: number };
