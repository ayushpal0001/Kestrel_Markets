import type {
  Asset,
    ChatMessage,
    ChatMessagesResponse,
    ChatRoom,
    ChatRoomsResponse,
    ChatReadResponse,
    LedgerEntry,
  Market,
  MarketOrder,
  MarketPosition,
  Meta,
    OrderSide,
    OrderType,
    ReferralDashboard,
    Session,
    SportSummary,
    SportsBet,
    SportsEvent,
    Trade,
    User,
    WalletLedgerEntry,
  } from "./types";
  import type { Progress } from "./progress";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export { API_BASE };

export class ApiError extends Error {
  status: number;
  payload: any;

  constructor(message: string, status: number, payload: any) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

function extractMessage(payload: any): string {
  if (!payload) return "Request failed";
  const message = payload.message;
  if (typeof message === "string") return message;
  if (Array.isArray(message)) return message.join(", ");
  if (message && typeof message === "object" && "issues" in message) {
    const first = message.issues?.[0];
    if (first) return `${first.path}: ${first.message}`;
  }
  return `Request failed (${payload.statusCode ?? "unknown"})`;
}

// The API sets kestrel_csrf on its own origin, so a cross-origin web app
// cannot read it. Auth responses now return the token instead; keep it in
// memory and fall back to the cookie for same-origin deployments.
let csrfToken: string | null = null;

function getCsrfToken(): string {
  if (csrfToken) return csrfToken;
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)kestrel_csrf=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : "";
}

// Cross-origin web app: fetch the token from the API on boot when the in-memory
// copy is gone (e.g. after a page reload). The endpoint needs the session cookie
// and is CORS-restricted to the configured web origins.
export async function bootstrapCsrf(): Promise<void> {
  if (csrfToken) return;
  try {
    const response = await fetch(`${API_BASE}/api/auth/csrf`, { credentials: "include" });
    if (response.ok) {
      const payload = await response.json();
      if (typeof payload?.csrfToken === "string") csrfToken = payload.csrfToken;
    }
  } catch {
    // No session or network error; the next auth call will establish a token.
  }
}

function rememberCsrf(payload: any): any {
  if (payload && typeof payload === "object" && typeof payload.csrfToken === "string") {
    csrfToken = payload.csrfToken;
  }
  return payload;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const csrf = getCsrfToken();
    if (csrf) headers.set("x-csrf-token", csrf);
  }

  const response = await fetch(`${API_BASE}/api${path}`, {
    ...init,
    method,
    headers,
    credentials: "include",
  });

  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(extractMessage(payload), response.status, payload);
  return payload as T;
}

function query(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export const authApi = {
  register: (body: Record<string, unknown>) =>
    apiFetch<{ user: User; csrfToken: string; devEmail?: string; referral?: { code: string; status: string } }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }).then((payload) => rememberCsrf(payload)),
  login: (body: { email: string; password: string }) =>
    apiFetch<{ user: User; csrfToken: string } | { mfaRequired: boolean; mfaToken: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }).then((payload) => rememberCsrf(payload)),
  mfaVerify: (mfaToken: string, code: string) =>
    apiFetch<{ user: User; csrfToken: string }>("/auth/mfa/verify", {
      method: "POST",
      body: JSON.stringify({ mfaToken, code }),
    }).then((payload) => rememberCsrf(payload)),
  forgotPassword: (email: string) => apiFetch<{ ok: boolean; devUrl?: string }>("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
  resetPassword: (token: string, password: string) =>
    apiFetch<{ ok: boolean }>("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) }),
  verifyEmail: (token: string) => apiFetch<{ ok: boolean }>("/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) }),
  resendVerification: (email: string) => apiFetch<{ ok: boolean }>("/auth/resend-verification", { method: "POST", body: JSON.stringify({ email }) }),
  mfaEnroll: () => apiFetch<{ secret: string; otpauthUri: string }>("/auth/mfa/enroll", { method: "POST" }),
  mfaConfirm: (code: string) => apiFetch<{ ok: boolean }>("/auth/mfa/confirm", { method: "POST", body: JSON.stringify({ code }) }),
  mfaDisable: (password: string, code: string) =>
    apiFetch<{ ok: boolean }>("/auth/mfa/disable", { method: "POST", body: JSON.stringify({ password, code }) }),
  logout: () => apiFetch<{ ok: boolean }>("/auth/logout", { method: "POST" }).finally(() => { csrfToken = null; }),
  csrf: bootstrapCsrf,
  me: () => apiFetch<User>("/users/me"),
  sessions: () => apiFetch<Session[]>("/auth/sessions"),
  revokeSession: (id: string) => apiFetch<{ ok: boolean }>(`/auth/sessions/${id}`, { method: "DELETE" }),
  updateProfile: (body: Partial<Record<"name" | "phone" | "locale" | "currency", string>>) =>
    apiFetch<User>("/users/me", { method: "PATCH", body: JSON.stringify(body) }),
  updateSettings: (body: Record<string, unknown>) => apiFetch<User>("/users/me/settings", { method: "PATCH", body: JSON.stringify(body) }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    apiFetch<{ ok: boolean }>("/users/me/change-password", { method: "POST", body: JSON.stringify(body) }),
  resetDemo: () => apiFetch<{ balance: number; currency: string }>("/users/demo/reset", { method: "POST" }),
  refill: (idempotencyKey?: string) =>
    apiFetch<{
      balance: string;
      currency: string;
      journal: { id: string; type: string; memo: string; createdAt: string; postings: any[] };
      refillsToday: number;
      cooldownUntil: string;
    }>("/users/demo/refill", { method: "POST", headers: idempotencyKey ? { "idempotency-key": idempotencyKey } : undefined }),
  walletLedger: (limit = 20) => apiFetch<WalletLedgerEntry[]>(`/users/me/wallet-ledger?limit=${limit}`),
  ledger: (limit = 20) => apiFetch<LedgerEntry[]>(`/users/me/ledger?limit=${limit}`),
  trades: (limit = 20) => apiFetch<Trade[]>(`/users/me/trades?limit=${limit}`),
};

export const chatApi = {
  rooms: () => apiFetch<ChatRoomsResponse>("/chat/rooms"),
  messages: (slug: string, limit = 50, before?: string) =>
    apiFetch<ChatMessagesResponse>(
      `/chat/rooms/${encodeURIComponent(slug)}/messages${query({ limit, before })}`,
    ),
  send: (slug: string, body: string) =>
    apiFetch<ChatMessage>(`/chat/rooms/${encodeURIComponent(slug)}/messages`, {
      method: "POST",
      body: JSON.stringify({ body }),
    }),
  markRead: (slug: string) =>
    apiFetch<ChatReadResponse>(`/chat/rooms/${encodeURIComponent(slug)}/read`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
};

export const progressApi = {
  me: () => apiFetch<Progress>("/progress/me"),
  checkIn: () => apiFetch<Progress>("/progress/check-in", { method: "POST", body: JSON.stringify({}) }),
};

export const referralApi = {
  me: () => apiFetch<ReferralDashboard>("/referral/me"),
  validate: (code: string) =>
    apiFetch<{ valid: boolean; code: string }>(`/referral/validate/${encodeURIComponent(code)}`),
};

export const assetsApi = {
  list: (params: { category?: string; query?: string; otc?: boolean; limit?: number } = {}) =>
    apiFetch<Asset[]>(
      `/assets${query({ category: params.category, query: params.query, otc: params.otc ? "true" : undefined, limit: params.limit ?? 100 })}`,
    ),
  meta: () => apiFetch<Meta>("/meta"),
};

export const marketsApi = {
  list: (params: { status?: string; category?: string; query?: string; limit?: number } = {}) =>
    apiFetch<Market[]>(
      `/markets${query({ status: params.status, category: params.category, query: params.query, limit: params.limit ?? 50 })}`,
    ),
  get: (slug: string) => apiFetch<Market>(`/markets/${encodeURIComponent(slug)}`),
  getMine: (slug: string) => apiFetch<Market>(`/markets/${encodeURIComponent(slug)}/my`),
  place: (
    slug: string,
    body: { outcomeId: string; side: OrderSide; type: OrderType; amount: number; price?: number; idempotencyKey: string },
  ) => apiFetch<MarketOrder>(`/markets/${encodeURIComponent(slug)}/orders`, { method: "POST", body: JSON.stringify(body) }),
  cancel: (orderId: string) => apiFetch<MarketOrder>(`/orders/${orderId}`, { method: "DELETE" }),
  orders: (status: "open" | "all" = "open") =>
    apiFetch<MarketOrder[]>(`/orders${status === "all" ? "?status=all" : ""}`),
  positions: (marketId?: string) =>
      apiFetch<MarketPosition[]>(`/positions${marketId ? `?marketId=${marketId}` : ""}`),
  };

  export const sportsApi = {
    list: (params: { sport?: string; status?: string; query?: string; limit?: number } = {}) =>
      apiFetch<{ events: SportsEvent[]; sports: SportSummary[] }>(
        `/sports${query({
          sport: params.sport,
          status: params.status,
          query: params.query,
          limit: params.limit ?? 60,
        })}`,
      ),
    get: (eventId: string) => apiFetch<SportsEvent>(`/sports/events/${encodeURIComponent(eventId)}`),
    bets: (status: "open" | "settled" | "cashed" | "all" = "open") =>
      apiFetch<SportsBet[]>(`/sports/bets?status=${status}`),
    place: (body: { stake: number; selectionIds: string[]; idempotencyKey: string; note?: string }) =>
      apiFetch<SportsBet>("/sports/bets", { method: "POST", body: JSON.stringify(body) }),
    cashout: (betId: string) =>
      apiFetch<SportsBet>(`/sports/bets/${betId}/cashout`, { method: "POST" }),
  };