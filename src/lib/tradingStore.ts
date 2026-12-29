import { supabase } from "./supabase";
import { calculateCharges, round2 } from "./market";
import type { Holding, Order, OrderSide, OrderType, Quote, Transaction } from "./types";

export interface AccountState {
  starting_capital: number;
  cash_balance: number;
}

type StoreListener = () => void;

class TradingStore {
  account: AccountState | null = null;
  orders: Order[] = [];
  holdings: Holding[] = [];
  transactions: Transaction[] = [];
  quotes: Map<string, Quote> = new Map();
  loading = true;
  private listeners = new Set<StoreListener>();
  private pollingTimer: number | null = null;

  subscribe(fn: StoreListener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  setQuotes(quotes: Map<string, Quote>) {
    this.quotes = quotes;
    this.emit();
    this.matchOpenOrders();
  }

  getQuote(symbol: string): Quote | null {
    return this.quotes.get(symbol) ?? null;
  }

  getLTP(symbol: string): number {
    return this.quotes.get(symbol)?.price ?? 0;
  }

  async init() {
    await this.loadAccount();
    await Promise.all([this.loadOrders(), this.loadHoldings(), this.loadTransactions()]);
    this.loading = false;
    this.emit();
    this.startPolling();
  }

  startPolling() {
    if (this.pollingTimer) return;
    this.pollingTimer = window.setInterval(() => {
      this.matchOpenOrders();
    }, 15000);
  }

  async loadAccount() {
    const { data, error } = await supabase.from("account").select("*").eq("id", 1).maybeSingle();
    if (error) throw error;
    if (!data) {
      const { data: created, error: insertError } = await supabase
        .from("account")
        .insert({ id: 1, starting_capital: 100000, cash_balance: 100000 })
        .select()
        .maybeSingle();
      if (insertError) throw insertError;
      this.account = created;
    } else {
      this.account = data;
    }
  }

  async loadOrders() {
    const { data, error } = await supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) throw error;
    this.orders = data ?? [];
  }

  async loadHoldings() {
    const { data, error } = await supabase.from("holdings").select("*");
    if (error) throw error;
    this.holdings = (data ?? []).filter((h: Holding) => h.quantity > 0);
  }

  async loadTransactions() {
    const { data, error } = await supabase.from("transactions").select("*").order("created_at", { ascending: false }).limit(1000);
    if (error) throw error;
    this.transactions = data ?? [];
  }

  private async addTx(tx: Partial<Transaction> & { type: Transaction["type"]; amount: number; description: string }) {
    const balance_after = round2(this.account?.cash_balance ?? 0);
    const { error } = await supabase.from("transactions").insert({ ...tx, balance_after });
    if (error) throw error;
    await this.loadTransactions();
  }

  // Place a new order. Validates against available cash and holdings.
  async placeOrder(input: {
    symbol: string;
    exchange: string;
    side: OrderSide;
    order_type: OrderType;
    quantity: number;
    limit_price?: number | null;
    stop_price?: number | null;
  }): Promise<{ ok: boolean; message: string; order?: Order }> {
    if (!this.account) return { ok: false, message: "Account not loaded" };
    if (input.quantity <= 0 || !Number.isInteger(input.quantity)) return { ok: false, message: "Quantity must be a positive whole number" };

    const quote = this.getQuote(input.symbol);
    const ltp = quote?.price;
    if (!ltp && input.order_type === "MARKET") {
      return { ok: false, message: "No live price available for this symbol. Cannot place market order." };
    }

    const refPrice = input.order_type === "MARKET" ? ltp! : (input.limit_price ?? ltp ?? 0);
    if (refPrice <= 0) return { ok: false, message: "Invalid price" };

    const estCharges = calculateCharges(input.side, refPrice, input.quantity).total;

    if (input.side === "BUY") {
      const estCost = refPrice * input.quantity + estCharges;
      if (estCost > this.account.cash_balance) {
        return { ok: false, message: `Insufficient funds. Need ₹${estCost.toFixed(2)}, available ₹${this.account.cash_balance.toFixed(2)}` };
      }
    } else {
      const holding = this.holdings.find((h) => h.symbol === input.symbol);
      if (!holding || holding.quantity < input.quantity) {
        return { ok: false, message: `Insufficient holdings. You have ${holding?.quantity ?? 0} shares of ${input.symbol}` };
      }
      // Check existing open SELL orders to prevent over-selling
      const openSellQty = this.orders
        .filter((o) => o.symbol === input.symbol && o.side === "SELL" && o.status === "OPEN")
        .reduce((sum, o) => sum + o.quantity, 0);
      if (openSellQty + input.quantity > holding.quantity) {
        return { ok: false, message: `Already have open SELL orders for ${openSellQty} shares. Total would exceed holdings.` };
      }
    }

    const { data, error } = await supabase
      .from("orders")
      .insert({
        symbol: input.symbol,
        exchange: input.exchange,
        side: input.side,
        order_type: input.order_type,
        quantity: input.quantity,
        limit_price: input.limit_price ?? null,
        stop_price: input.stop_price ?? null,
        status: "OPEN",
      })
      .select()
      .maybeSingle();
    if (error) return { ok: false, message: `Failed to place order: ${error.message}` };

    this.orders = [data as Order, ...this.orders];
    this.emit();
    await this.matchOpenOrders();
    return { ok: true, message: "Order placed", order: data as Order };
  }

  // Match OPEN orders against current prices. Called after quotes update.
  async matchOpenOrders() {
    if (!this.account) return;
    const open = this.orders.filter((o) => o.status === "OPEN");
    if (open.length === 0) return;
    let anyFilled = false;
    for (const order of open) {
      const quote = this.getQuote(order.symbol);
      if (!quote?.price) continue;
      const ltp = quote.price;
      let shouldFill = false;
      let fillPrice = ltp;

      if (order.order_type === "MARKET") {
        shouldFill = true;
      } else if (order.order_type === "LIMIT") {
        shouldFill = order.side === "BUY" ? ltp <= (order.limit_price ?? 0) : ltp >= (order.limit_price ?? Infinity);
        fillPrice = order.limit_price ?? ltp;
      } else if (order.order_type === "SL") {
        const triggered = order.side === "BUY" ? ltp >= (order.stop_price ?? 0) : ltp <= (order.stop_price ?? Infinity);
        if (triggered) {
          shouldFill = order.side === "BUY" ? ltp <= (order.limit_price ?? Infinity) : ltp >= (order.limit_price ?? 0);
          fillPrice = order.limit_price ?? ltp;
        }
      } else if (order.order_type === "SL-M") {
        shouldFill = order.side === "BUY" ? ltp >= (order.stop_price ?? 0) : ltp <= (order.stop_price ?? Infinity);
        fillPrice = ltp;
      }

      if (shouldFill) {
        await this.executeOrder(order, fillPrice);
        anyFilled = true;
      }
    }
    if (anyFilled) this.emit();
  }

  private async executeOrder(order: Order, fillPrice: number) {
    if (!this.account) return;
    const qty = order.quantity;
    const charges = calculateCharges(order.side, fillPrice, qty);
    const gross = fillPrice * qty;
    let cashDelta = 0;

    if (order.side === "BUY") {
      cashDelta = -(gross + charges.total);
    } else {
      cashDelta = gross - charges.total;
    }

    const newBalance = round2(this.account.cash_balance + cashDelta);
    if (order.side === "BUY" && newBalance < 0) return; // safety

    // Update holdings (returns realized P&L on sells)
    const realizedPnl = await this.updateHoldings(order.symbol, order.exchange, order.side, qty, fillPrice);

    // Update account cash
    const { error: accErr } = await supabase
      .from("account")
      .update({ cash_balance: newBalance, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (accErr) return;

    this.account.cash_balance = newBalance;

    // Mark order executed
    const { error: ordErr } = await supabase
      .from("orders")
      .update({
        status: "EXECUTED",
        filled_quantity: qty,
        filled_price: fillPrice,
        charges: charges.total,
        realized_pnl: order.side === "SELL" ? realizedPnl : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);
    if (ordErr) return;

    // Record transactions
    await this.addTx({
      type: order.side,
      amount: round2(order.side === "BUY" ? -(gross + charges.total) : gross - charges.total),
      symbol: order.symbol,
      quantity: qty,
      price: fillPrice,
      description: `${order.side} ${qty} ${order.symbol} @ ₹${fillPrice.toFixed(2)} (charges ₹${charges.total.toFixed(2)})`,
      order_id: order.id,
    });

    this.orders = this.orders.map((o) =>
      o.id === order.id
        ? { ...o, status: "EXECUTED" as const, filled_quantity: qty, filled_price: fillPrice, charges: charges.total, realized_pnl: order.side === "SELL" ? realizedPnl : null }
        : o
    );
    await this.loadHoldings();
    this.emit();
  }

  private async updateHoldings(symbol: string, exchange: string, side: OrderSide, qty: number, price: number): Promise<number> {
    const { data: existing } = await supabase.from("holdings").select("*").eq("symbol", symbol).maybeSingle();
    if (!existing) {
      if (side === "BUY") {
        await supabase.from("holdings").insert({ symbol, exchange, quantity: qty, avg_price: price });
      }
      return 0;
    }
    let newQty = existing.quantity;
    let newAvg = existing.avg_price;
    let realizedPnl = existing.realized_pnl ?? 0;

    if (side === "BUY") {
      newQty = existing.quantity + qty;
      newAvg = (existing.quantity * existing.avg_price + qty * price) / newQty;
    } else {
      if (existing.quantity < qty) return 0;
      const tradePnl = (price - existing.avg_price) * qty;
      realizedPnl += tradePnl;
      newQty = existing.quantity - qty;
      if (newQty === 0) {
        await supabase.from("holdings").delete().eq("symbol", symbol);
        await this.loadHoldings();
        return round2(tradePnl);
      }
    }

    await supabase
      .from("holdings")
      .update({
        quantity: newQty,
        avg_price: round2(newAvg),
        realized_pnl: round2(realizedPnl),
        updated_at: new Date().toISOString(),
      })
      .eq("symbol", symbol);
    await this.loadHoldings();
    return side === "SELL" ? round2((price - existing.avg_price) * qty) : 0;
  }

  async cancelOrder(orderId: string) {
    const { error } = await supabase
      .from("orders")
      .update({ status: "CANCELLED", updated_at: new Date().toISOString() })
      .eq("id", orderId)
      .eq("status", "OPEN");
    if (!error) {
      this.orders = this.orders.map((o) => (o.id === orderId && o.status === "OPEN" ? { ...o, status: "CANCELLED" as const } : o));
      this.emit();
    }
  }

  async modifyOrder(orderId: string, updates: { quantity?: number; limit_price?: number; stop_price?: number }) {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order || order.status !== "OPEN") return { ok: false, message: "Order not open" };
    const { error } = await supabase
      .from("orders")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", orderId)
      .eq("status", "OPEN");
    if (error) return { ok: false, message: error.message };
    this.orders = this.orders.map((o) => (o.id === orderId ? { ...o, ...updates } : o));
    this.emit();
    await this.matchOpenOrders();
    return { ok: true, message: "Order modified" };
  }

  // Edit starting capital from Settings. Does NOT touch transaction history.
  // mode 'fresh' = new practice session (clears orders/holdings, cash = new capital)
  // mode 'apply' = keep current positions, just update starting_capital figure
  async editStartingCapital(newCapital: number, mode: "fresh" | "apply") {
    if (!this.account) return { ok: false, message: "Account not loaded" };
    if (newCapital < 1000 || newCapital > 100000000) {
      return { ok: false, message: "Starting capital must be between ₹1,000 and ₹10 crore" };
    }

    if (mode === "fresh") {
      // Archive: clear orders, holdings and transactions; reset cash to new capital
      await supabase.from("orders").delete().neq("id", "00000000-0000-0000-0000-000000000000");
      await supabase.from("holdings").delete().neq("symbol", "__none__");
      await supabase.from("transactions").delete().neq("id", "00000000-0000-0000-0000-000000000000");
      const { error } = await supabase
        .from("account")
        .update({ starting_capital: newCapital, cash_balance: newCapital, updated_at: new Date().toISOString() })
        .eq("id", 1);
      if (error) return { ok: false, message: error.message };
      this.account = { starting_capital: newCapital, cash_balance: newCapital };
      this.orders = [];
      this.holdings = [];
      this.transactions = [];
      await this.addTx({ type: "DEPOSIT", amount: newCapital, description: `New practice session - starting capital ₹${newCapital.toLocaleString("en-IN")}` });
      this.emit();
      return { ok: true, message: "New practice session started with fresh capital" };
    } else {
      // Keep positions and history intact; only change the starting_capital reference figure
      const { error } = await supabase
        .from("account")
        .update({ starting_capital: newCapital, updated_at: new Date().toISOString() })
        .eq("id", 1);
      if (error) return { ok: false, message: error.message };
      this.account = { ...this.account, starting_capital: newCapital };
      this.emit();
      return { ok: true, message: "Starting capital updated. All transactions preserved." };
    }
  }

  async resetAccount() {
    if (!this.account) return { ok: false, message: "Account not loaded" };
    await supabase.from("orders").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabase.from("holdings").delete().neq("symbol", "__none__");
    await supabase.from("transactions").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    const { error } = await supabase
      .from("account")
      .update({ cash_balance: this.account.starting_capital, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) return { ok: false, message: error.message };
    this.account.cash_balance = this.account.starting_capital;
    this.orders = [];
    this.holdings = [];
    this.transactions = [];
    await this.addTx({ type: "DEPOSIT", amount: this.account.starting_capital, description: "Account reset to starting capital" });
    this.emit();
    return { ok: true, message: "Account reset to starting capital" };
  }

  // Derived portfolio values
  getInvestedValue(): number {
    return this.holdings.reduce((sum, h) => {
      const ltp = this.getLTP(h.symbol) || h.avg_price;
      return sum + ltp * h.quantity;
    }, 0);
  }

  getTotalPortfolioValue(): number {
    return (this.account?.cash_balance ?? 0) + this.getInvestedValue();
  }

  getUnrealizedPnl(): number {
    return this.holdings.reduce((sum, h) => {
      const ltp = this.getLTP(h.symbol) || h.avg_price;
      return sum + (ltp - h.avg_price) * h.quantity;
    }, 0);
  }

  getTotalRealizedPnl(): number {
    return this.holdings.reduce((sum, h) => sum + (h.realized_pnl ?? 0), 0);
  }

  getDailyPnl(): number {
    return this.holdings.reduce((sum, h) => {
      const quote = this.getQuote(h.symbol);
      if (!quote?.previousClose) return sum;
      return sum + (quote.price! - quote.previousClose) * h.quantity;
    }, 0);
  }
}

export const store = new TradingStore();
