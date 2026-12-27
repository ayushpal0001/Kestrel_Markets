function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  apiUrl: process.env.API_URL ?? "http://localhost:4000",
  databaseUrl: required("DATABASE_URL"),
  jwtSecret: required("JWT_SECRET"),
  jwtRefreshSecret: required("JWT_REFRESH_SECRET"),
  csrfSecret: required("CSRF_SECRET"),
  mfaEncryptionKey: required("MFA_ENCRYPTION_KEY"),
  cookieSecure: process.env.COOKIE_SECURE === "true",
  cookieSameSite: (process.env.COOKIE_SAME_SITE ?? "lax") as "lax" | "none" | "strict",
  devEmailLinks: process.env.DEV_EMAIL_LINKS === "true",
  corsOrigins: (process.env.CORS_ORIGINS ?? "http://localhost:3000")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean),
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    callbackUrl: process.env.GOOGLE_CALLBACK_URL ?? "http://localhost:4000/api/auth/google/callback",
  },
  realMoney: process.env.REAL_MONEY_ENABLED === "true",
  // Demo house-edge mode: on by default for simulation builds, off for real money.
  // It changes game difficulty and demo settlement policy, never provably-fair seeds.
  harshMode: process.env.DEMO_HARSH_MODE !== "false" && process.env.REAL_MONEY_ENABLED !== "true",
  lossRate: (() => {
    const value = Number(process.env.DEMO_LOSS_RATE ?? 0.70);
    return Number.isFinite(value) ? Math.min(Math.max(value, 0.5), 0.95) : 0.70;
  })(),
  demoBalance: Number(process.env.DEFAULT_DEMO_BALANCE ?? 10000),
  referralReward: process.env.REFERRAL_REWARD ?? "5.00",
  tickMs: Number(process.env.MARKET_TICK_MS ?? 500),
  defaultCountry: process.env.DEFAULT_SIGNUP_COUNTRY ?? "IN",
  smtp: {
    host: process.env.SMTP_HOST ?? "",
    port: Number(process.env.SMTP_PORT ?? 587),
    user: process.env.SMTP_USER ?? "",
    pass: process.env.SMTP_PASS ?? "",
    from: process.env.SMTP_FROM ?? "Kestrel Markets <no-reply@kestrel.example>",
  },
  featureFlags: (() => {
    try {
      return JSON.parse(process.env.FEATURE_FLAGS ?? "{}") as Record<string, boolean>;
    } catch {
      return {};
    }
  })(),
};

export const isProduction = process.env.NODE_ENV === "production";