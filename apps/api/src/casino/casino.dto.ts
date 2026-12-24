import { z } from "zod";

const bet = z.coerce.number().min(0.1).max(10_000);
const idempotencyKey = z.string().min(8).max(200);
const clientSeed = z.string().min(1).max(64).regex(/^[A-Za-z0-9_:.-]+$/, "Client seed may only contain letters, numbers and _ : . -");

const diceParams = z.object({
  mode: z.enum(["UNDER", "OVER"]),
  target: z.coerce.number().min(2).max(98),
});

const limboParams = z.object({
  target: z.coerce.number().min(1.01).max(1000),
});

const minesParams = z.object({
  mines: z.coerce.number().int().min(3).max(15),
  picks: z.coerce.number().int().min(1).max(22),
});

const plinkoParams = z.object({
  rows: z.literal(8).optional(),
  risk: z.enum(["low", "high"]).optional(),
});

const crashParams = z.object({
  autoCashout: z.coerce.number().min(1.01).max(1000),
});

const crashStart = z.object({
  bet,
  autoCashout: z.coerce.number().min(1.01).max(1000),
  clientSeed: clientSeed.optional(),
  idempotencyKey,
});

export const startCrashSchema = crashStart;
export type StartCrashInput = z.infer<typeof crashStart>;

const tableBet = z.object({
  bet,
  idempotencyKey,
});

export const placeTableBetSchema = tableBet;
export type PlaceTableBetInput = z.infer<typeof tableBet>;

export const placeRoundSchema = z.discriminatedUnion("game", [
  z.object({
    game: z.literal("DICE"),
    bet,
    params: diceParams,
    clientSeed: clientSeed.optional(),
    idempotencyKey,
  }),
  z.object({
    game: z.literal("LIMBO"),
    bet,
    params: limboParams,
    clientSeed: clientSeed.optional(),
    idempotencyKey,
  }),
  z.object({
    game: z.literal("MINES"),
    bet,
    params: minesParams,
    clientSeed: clientSeed.optional(),
    idempotencyKey,
  }),
  z.object({
    game: z.literal("PLINKO"),
    bet,
    params: plinkoParams.default({}),
    clientSeed: clientSeed.optional(),
    idempotencyKey,
  }),
  z.object({
    game: z.literal("CRASH"),
    bet,
    params: crashParams,
    clientSeed: clientSeed.optional(),
    idempotencyKey,
  }),
]);

export type PlaceRoundInput = z.infer<typeof placeRoundSchema>;