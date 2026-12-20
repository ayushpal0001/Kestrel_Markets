import { z } from "zod";

export const placeSportsBetSchema = z.object({
  stake: z.union([z.number(), z.string()]).transform((value) => Number(value)),
  selectionIds: z.array(z.string().min(1)).min(1).max(20),
  idempotencyKey: z.string().min(8).max(200),
  note: z.string().max(200).optional(),
});

export const finishEventSchema = z.object({
  homeScore: z.number().int().nonnegative(),
  awayScore: z.number().int().nonnegative(),
  note: z.string().max(200).optional(),
});