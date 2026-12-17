export const MICROS_PER_UNIT = 1_000_000n;

export type MoneyInput = string | number | bigint;

/** Parse a decimal amount into micro-units. Rejects floats that cannot be represented exactly. */
export function toMicros(amount: MoneyInput, decimals = 6): bigint {
  if (typeof amount === "bigint") return amount;
  if (typeof amount === "number") {
    if (!Number.isFinite(amount)) throw new Error("Amount must be finite");
    // Number is accepted only when it has a short, exact decimal representation.
    const text = amount.toString();
    if (text.includes("e") || text.includes("E")) throw new Error("Amount must not use exponent notation");
    return parseDecimalToMicros(text, decimals);
  }
  return parseDecimalToMicros(amount, decimals);
}

function parseDecimalToMicros(input: string, inputDecimals = 6): bigint {
  const text = input.trim();
  if (!/^-?\d+(\.\d+)?$/.test(text)) throw new Error(`Invalid amount: ${input}`);
  const negative = text.startsWith("-");
  const unsigned = negative ? text.slice(1) : text;
  const [whole, fraction = ""] = unsigned.split(".");
  if (fraction.length > inputDecimals) throw new Error(`Amount has more than ${inputDecimals} decimals`);
  if (whole.length > 40) throw new Error("Amount is too large");
  const padded = fraction + "0".repeat(6 - fraction.length);
  const value = BigInt(whole + padded) * (negative ? -1n : 1n);
  return value;
}

export function formatMicros(amount: bigint, currency = "USD", decimals = 2): string {
  const negative = amount < 0n;
  const abs = negative ? -amount : amount;
  const units = 1_000_000n;
  const whole = abs / units;
  const frac = (abs % units).toString().padStart(6, "0").slice(0, decimals);
  return `${negative ? "-" : ""}${whole}.${frac}`;
}

export function assertNonNegative(amount: bigint, label = "amount"): void {
  if (amount < 0n) throw new Error(`${label} must be non-negative`);
}