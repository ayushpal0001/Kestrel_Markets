import { z } from "zod";

export const placeTradeSchema = z
  .object({
    assetId: z.string().min(1),
    direction: z.enum(["UP", "DOWN"]),
    stake: z.union([z.number(), z.string()]).transform(Number).refine((value) => Number.isFinite(value) && value > 0, "Stake must be positive"),
    expirySeconds: z.number().int().min(5).max(14400).optional(),
    expiryAt: z.string().datetime().optional(),
    accountType: z.enum(["DEMO", "LIVE"]).default("DEMO"),
    idempotencyKey: z.string().min(8).max(160),
  })
  .refine((value) => Boolean(value.expiryAt || value.expirySeconds), {
    message: "Provide expirySeconds or expiryAt",
    path: ["expirySeconds"],
  });