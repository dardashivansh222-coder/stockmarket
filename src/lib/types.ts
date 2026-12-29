export interface Instrument {
  symbol: string;
  name: string;
  exchange: string;
  sector: string | null;
  is_index: boolean;
  is_etf: boolean;
  market_cap_category: string | null;
  yahoo_suffix: string;
}

export interface Quote {
  symbol: string;
  yahooSymbol: string;
  price: number | null;
  previousClose: number | null;
  change: number | null;
  changePercent: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  volume: number | null;
  marketState: string | null;
  updatedAt: number;
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type OrderSide = "BUY" | "SELL";
export type OrderType = "MARKET" | "LIMIT" | "SL" | "SL-M";
export type OrderStatus = "OPEN" | "EXECUTED" | "CANCELLED" | "REJECTED";

export interface Order {
  id: string;
  symbol: string;
  exchange: string;
  side: OrderSide;
  order_type: OrderType;
  quantity: number;
  limit_price: number | null;
  stop_price: number | null;
  status: OrderStatus;
  filled_quantity: number;
  filled_price: number | null;
  charges: number;
  realized_pnl: number | null;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  type: "DEPOSIT" | "WITHDRAWAL" | "BUY" | "SELL" | "CHARGES" | "REALIZED_PNL" | "CASH_ADJUSTMENT";
  amount: number;
  symbol: string | null;
  quantity: number | null;
  price: number | null;
  description: string;
  order_id: string | null;
  balance_after: number | null;
  created_at: string;
}

export interface Holding {
  symbol: string;
  exchange: string;
  quantity: number;
  avg_price: number;
  realized_pnl: number;
}

export interface Watchlist {
  id: string;
  name: string;
}

export interface WatchlistItem {
  id: string;
  watchlist_id: string;
  symbol: string;
  exchange: string;
}

export interface JournalEntry {
  id: string;
  symbol: string | null;
  trade_date: string;
  strategy: string | null;
  reason: string | null;
  mistakes: string | null;
  observations: string | null;
  outcome: string | null;
  created_at: string;
}
