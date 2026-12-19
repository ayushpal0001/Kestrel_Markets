/**
 * Price-time priority matching engine for binary prediction markets.
 *
 * Prices are integer cents (1..99) and amounts are integer USD cents, so the
 * engine never performs binary floating point money math. One share costs the
 * price in cents; a 45c buy for $45.00 gets 100 shares.
 */

export type OrderSide = "BUY" | "SELL";
export type OrderType = "LIMIT" | "MARKET";

export interface OrderIntent {
  id: string;
  outcomeId: string;
  side: OrderSide;
  type: OrderType;
  /** Limit price in cents; null for market orders. */
  price: number | null;
  /** Quoted amount in cents (the USD amount the order is willing to spend/receive). */
  amountCents: number;
}

export interface RestingOrder extends OrderIntent {
  remainingCents: number;
  remainingShares: number;
  /** Monotonic arrival sequence, used for time priority. */
  seq: number;
}

export interface MatchFill {
  makerOrderId: string;
  takerOrderId: string;
  price: number;
  amountCents: number;
  shares: number;
}

export interface MatchResult {
  fills: MatchFill[];
  remainingCents: number;
  remainingShares: number;
  /** Non-null when a limit order could not be fully filled and rests. */
  rest: RestingOrder | null;
}

export interface OrderBook {
  bids: RestingOrder[];
  asks: RestingOrder[];
}

const SHARE_DECIMALS = 6;

export function roundShares(value: number): number {
  const factor = 10 ** SHARE_DECIMALS;
  return Math.round(value * factor) / factor;
}

export function createBook(): OrderBook {
  return { bids: [], asks: [] };
}

export function bookFromOrders(orders: RestingOrder[]): OrderBook {
  const book = createBook();
  for (const order of orders) {
    if (order.side === "BUY") book.bids.push(order);
    else book.asks.push(order);
  }
  sortBook(book);
  return book;
}

export function sortBook(book: OrderBook): void {
  book.bids.sort((a, b) => b.price! - a.price! || a.seq - b.seq);
  book.asks.sort((a, b) => a.price! - b.price! || a.seq - b.seq);
}

export function bestBid(book: OrderBook): number | null {
  return book.bids.length > 0 ? book.bids[0].price! : null;
}

export function bestAsk(book: OrderBook): number | null {
  return book.asks.length > 0 ? book.asks[0].price! : null;
}

export function midPrice(book: OrderBook): number | null {
  const bid = bestBid(book);
  const ask = bestAsk(book);
  if (bid === null && ask === null) return null;
  if (bid === null) return ask;
  if (ask === null) return bid;
  return Math.round((bid + ask) / 2);
}

export function sideDepth(book: OrderBook, side: OrderSide): number {
  return (side === "BUY" ? book.bids : book.asks).reduce((sum, order) => sum + order.remainingCents, 0);
}

/**
 * Match an incoming order against the book. The incoming order is never added
 * to the book; if it rests, the caller persists the returned `rest` order.
 *
 * A limit order trades at the maker's price and fills against the opposite side
 * in price-time order. Market orders sweep the entire available liquidity and
 * never rest; any leftover is reported in `remainingCents` so the caller can
 * cancel/refund it.
 */
export function matchIncoming(book: OrderBook, incoming: RestingOrder): MatchResult {
  const fills: MatchFill[] = [];
  let remainingCents = incoming.amountCents;
  let remainingShares =
    incoming.type === "LIMIT" && incoming.price !== null
      ? roundShares(incoming.amountCents / incoming.price)
      : 0;

  const opposite = incoming.side === "BUY" ? book.asks : book.bids;
  const ascending = incoming.side === "BUY";

  while (remainingCents > 0 && opposite.length > 0) {
    const maker = ascending ? opposite[0] : opposite[0];
    const price = maker.price!;
    const crosses = incoming.side === "BUY" ? price <= (incoming.price ?? Number.MAX_SAFE_INTEGER) : price >= (incoming.price ?? 0);
    if (!crosses) break;

    const tradeCents = Math.min(remainingCents, maker.remainingCents);
    if (tradeCents <= 0) {
      if (maker.remainingCents <= 0) opposite.shift();
      continue;
    }
    const shares = roundShares(tradeCents / price);
    fills.push({
      makerOrderId: maker.id,
      takerOrderId: incoming.id,
      price,
      amountCents: tradeCents,
      shares,
    });
    remainingCents -= tradeCents;
    remainingShares = roundShares(remainingShares - shares);
    maker.remainingCents -= tradeCents;
    maker.remainingShares = roundShares(maker.remainingShares - shares);
    if (maker.remainingCents <= 0) opposite.shift();
  }

  let rest: RestingOrder | null = null;
  if (incoming.type === "LIMIT" && remainingCents > 0) {
    rest = {
      ...incoming,
      price: incoming.price,
      remainingCents,
      remainingShares,
    };
    if (incoming.side === "BUY") book.bids.push(rest);
    else book.asks.push(rest);
    sortBook(book);
  }

  return { fills, remainingCents, remainingShares, rest };
}

/** Build a resting order from persisted fields (remaining amounts after fills). */
export function toRestingOrder(order: {
  id: string;
  outcomeId: string;
  side: OrderSide;
  type: OrderType;
  price: number | null;
  amountCents: number;
  filledAmountCents: number;
  seq: number;
}): RestingOrder {
  const remainingCents = Math.max(0, order.amountCents - order.filledAmountCents);
  const price = order.price ?? 1;
  return {
    id: order.id,
    outcomeId: order.outcomeId,
    side: order.side,
    type: order.type,
    price,
    amountCents: order.amountCents,
    remainingCents,
    remainingShares: roundShares(remainingCents / price),
    seq: order.seq,
  };
}