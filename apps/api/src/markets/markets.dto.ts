import { z } from "zod";

export const placeOrderSchema = z.object({
  outcomeId: z.string().min(1),
  side: z.enum(["BUY", "SELL"]),
  type: z.enum(["LIMIT", "MARKET"]).default("LIMIT"),
  amount: z.coerce.number().positive(),
  price: z.coerce.number().positive().max(100).optional(),
  idempotencyKey: z.string().min(8).max(200),
});

export const resolveMarketSchema = z.object({
  outcomeId: z.string().min(1),
  resolutionSource: z.string().min(1).max(200).default("admin"),
});