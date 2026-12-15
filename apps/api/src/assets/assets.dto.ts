import { z } from "zod";

export const listAssetsSchema = z.object({
  category: z.string().optional().default("ALL"),
  query: z.string().optional().default(""),
  otc: z.enum(["true", "false"]).optional(),
  includeDisabled: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});