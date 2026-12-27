import { apiFetch } from "./api";

export type VipTier = {
  code: string;
  name: string;
  rateBps: number;
  rate: string;
  minTurnover: string;
};

export type NextTier = {
  code: string;
  name: string;
  minTurnover: string;
  remaining: string;
} | null;

export type Accrual = {
  id: string;
  periodStart: string;
  periodEnd: string;
  tierCode: string;
  rateBps: number;
  turnover: string;
  amount: string;
};

export type LoyaltySnapshot = {
  tier: VipTier;
  nextTier: NextTier;
  lifetimeTurnover: string;
  today: {
    start: string;
    end: string;
    turnover: string;
    accrualAmount: string;
    topUp: string;
    credited: boolean;
    accrual: {
      id: string;
      amount: string;
      turnover: string;
      tierCode: string;
      rateBps: number;
      createdAt: string;
    };
  };
  recent: Accrual[];
  totals: {
    trades: number;
    casinoRounds: number;
    sportsBets: number;
    rakebackCredited: string;
  };
};

export type AffiliateItem = {
  id: string;
  referralCodeId: string;
  refereeId: string | null;
  amount: string;
  status: string;
  periodStart: string;
  paidAt: string | null;
};

export type AffiliateSnapshot = {
  commissionRate: string;
  pending: string;
  paid: string;
  total: string;
  items: AffiliateItem[];
};

export type Promo = {
  id: string;
  code: string;
  type: string;
  value: string;
  minDeposit: string;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
};

export type RedeemResult = {
  alreadyRedeemed: boolean;
  code: string;
  amount: string;
  redemptionId: string;
};

export const loyaltyApi = {
  me: () => apiFetch<LoyaltySnapshot>("/loyalty/me"),
};

export const affiliateApi = {
  me: () => apiFetch<AffiliateSnapshot>("/affiliate/me"),
};

export const promoApi = {
  list: () => apiFetch<Promo[]>("/promo"),
  redeem: (code: string) =>
    apiFetch<RedeemResult>("/promo/redeem", { method: "POST", body: JSON.stringify({ code }) }),
};