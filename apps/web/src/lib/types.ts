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