import { z } from "zod";

export const CURRENCY_CODES = ["USD", "BTC", "ETH", "USDT", "USDC", "SOL", "LTC"] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];

export const currencySchema = z.string().refine((value): value is CurrencyCode => (CURRENCY_CODES as readonly string[]).includes(value.toUpperCase()), {
  message: "Unsupported currency",
});

/** Decimal string with at most 6 decimals, optional sign. Money values are sent as strings, never floats. */
export const amountSchema = z
  .string()
  .regex(/^-?\d+(\.\d{1,6})?$/, "Use a decimal string with at most 6 decimals");

export const positiveAmountSchema = amountSchema.refine((value) => Number(value) > 0, "Must be greater than zero");

export const idempotencyKeySchema = z.string().min(8).max(128);

export const emailSchema = z.string().email("Invalid email address");

export const signupSchema = z.object({
  name: z.string().min(2).max(80),
  email: emailSchema,
  password: z.string().min(10, "Use at least 10 characters").max(128),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  country: z.string().length(2),
  marketingConsent: z.boolean().default(false),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const mfaVerifySchema = z.object({
  mfaToken: z.string().min(10),
  code: z.string().length(6),
});

export const settingsUpdateSchema = z.object({
  locale: z.string().max(10).optional(),
  currency: currencySchema.optional(),
  theme: z.enum(["dark", "light"]).optional(),
  soundEnabled: z.boolean().optional(),
  oneClickTrade: z.boolean().optional(),
  confirmations: z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
  pushNotifications: z.boolean().optional(),
  depositLimit: amountSchema.nullable().optional(),
  dailyLossLimit: amountSchema.nullable().optional(),
  sessionReminderMin: z.number().int().min(0).max(1440).nullable().optional(),
});

/** A ledger posting is persisted as a BigInt string in JSON. */
export const ledgerPostingSchema = z.object({
  accountId: z.string().min(1),
  amountMicros: z.string().regex(/^-?\d+$/, "BigInt must be a decimal string"),
});

export const ledgerEntrySchema = z.object({
  id: z.string(),
  idempotencyKey: z.string(),
  type: z.string(),
  memo: z.string(),
  createdAt: z.number(),
  postings: z.array(ledgerPostingSchema),
});

export const createOrderSchema = z.object({
  marketId: z.string().min(1),
  outcomeId: z.string().min(1),
  side: z.enum(["BUY", "SELL"]),
  type: z.enum(["LIMIT", "MARKET", "POST_ONLY"]),
  price: amountSchema.optional(),
  shareAmount: positiveAmountSchema,
  timeInForce: z.enum(["GTC", "GTD"]).optional(),
  expireAt: z.string().datetime().optional(),
  idempotencyKey: idempotencyKeySchema,
});

export const createBetSchema = z.object({
  product: z.enum(["market", "casino", "sports"]),
  stake: positiveAmountSchema,
  currency: currencySchema,
  idempotencyKey: idempotencyKeySchema,
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const walletSchema = z.object({
  id: z.string(),
  userId: z.string(),
  accountType: z.enum(["DEMO", "LIVE"]),
  currency: currencySchema,
  balanceMicros: z.string(),
  updatedAt: z.string(),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type SettingsUpdate = z.infer<typeof settingsUpdateSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type CreateBetInput = z.infer<typeof createBetSchema>;
export type LedgerPosting = z.infer<typeof ledgerPostingSchema>;
export type LedgerEntryInput = z.infer<typeof ledgerEntrySchema>;