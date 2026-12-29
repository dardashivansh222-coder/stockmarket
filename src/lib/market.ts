// Indian market timing: 09:15 - 15:30 IST, Mon-Fri
// Pre-open: 09:00 - 09:15 IST

export interface MarketStatus {
  status: "PRE_OPEN" | "OPEN" | "CLOSED" | "WEEKEND";
  label: string;
  istTime: string;
  nextEvent: string;
}

function getISTParts(d: Date) {
  const ist = new Date(d.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  return {
    hours: ist.getHours(),
    minutes: ist.getMinutes(),
    day: ist.getDay(),
    seconds: ist.getSeconds(),
  };
}

export function getMarketStatus(now: Date = new Date()): MarketStatus {
  const { hours, minutes, day } = getISTParts(now);
  const mins = hours * 60 + minutes;
  const istTime = now.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour12: false });

  if (day === 0 || day === 6) {
    return { status: "WEEKEND", label: "Weekend", istTime, nextEvent: "Opens Monday 09:15 IST" };
  }
  if (mins >= 540 && mins < 555) {
    return { status: "PRE_OPEN", label: "Pre-Open", istTime, nextEvent: "Market opens 09:15 IST" };
  }
  if (mins >= 555 && mins < 930) {
    return { status: "OPEN", label: "Market Open", istTime, nextEvent: "Closes 15:30 IST" };
  }
  return { status: "CLOSED", label: "Market Closed", istTime, nextEvent: mins < 540 ? "Opens 09:15 IST" : "Opens tomorrow 09:15 IST" };
}

// Transaction charges based on Indian discount broker (Zerodha-style)
export interface Charges {
  brokerage: number;
  stt: number;
  exchangeTxn: number;
  gst: number;
  sebi: number;
  stampDuty: number;
  total: number;
}

export function calculateCharges(side: "BUY" | "SELL", price: number, quantity: number): Charges {
  const turnover = price * quantity;
  const brokerage = 0; // discount broker model
  const stt = side === "SELL" ? turnover * 0.00025 : 0;
  const exchangeTxn = turnover * 0.0000322;
  const sebi = turnover * 0.000001;
  const gst = (brokerage + exchangeTxn + sebi) * 0.18;
  const stampDuty = side === "BUY" ? turnover * 0.00015 : 0;
  const total = brokerage + stt + exchangeTxn + gst + sebi + stampDuty;
  return {
    brokerage: round2(brokerage),
    stt: round2(stt),
    exchangeTxn: round2(exchangeTxn),
    gst: round2(gst),
    sebi: round2(sebi),
    stampDuty: round2(stampDuty),
    total: round2(total),
  };
}

export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function formatINR(n: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-IN").format(n);
}

export function formatCompact(n: number): string {
  if (n >= 1e7) return `${(n / 1e7).toFixed(2)}Cr`;
  if (n >= 1e5) return `${(n / 1e5).toFixed(2)}L`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toFixed(0);
}
