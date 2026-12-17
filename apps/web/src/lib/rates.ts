export const SIMULATED_RATES: Record<string, number> = {
  USD: 1,
  BTC: 100_000,
  ETH: 4_000,
  USDT: 1,
  USDC: 1,
  SOL: 180,
  LTC: 80,
};

export const CURRENCIES = Object.keys(SIMULATED_RATES);

const DECIMALS: Record<string, number> = { BTC: 8, ETH: 6, SOL: 4, LTC: 4, USDT: 2, USDC: 2, USD: 2 };

export function simulatedUnits(usd: number, currency: string): number {
  const rate = SIMULATED_RATES[currency] ?? 1;
  return usd / rate;
}

export function fiatValue(amount: number, currency: string): number {
  const rate = SIMULATED_RATES[currency] ?? 1;
  return amount * rate;
}

export function decimalsFor(currency: string): number {
  return DECIMALS[currency] ?? 2;
}

export function formatSimulated(amount: number, currency: string): string {
  const decimals = decimalsFor(currency);
  return `${new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(amount)} ${currency}`;
}