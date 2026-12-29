import { useState } from "react";
import { GraduationCap, CheckCircle2, XCircle } from "lucide-react";

interface Lesson {
  id: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  title: string;
  body: string[];
  quiz: { q: string; options: string[]; answer: number };
}

const LESSONS: Lesson[] = [
  {
    id: "what-is-stock",
    level: "Beginner",
    title: "What is a stock?",
    body: [
      "A stock (or share) is a small piece of ownership in a company. If a company has 100 crore shares and you own 1 share, you own one hundred-millionth of that business.",
      "As the company grows and earns profits, the value of your piece tends to grow. Shareholders earn in two ways: price appreciation (buy at ₹100, sell at ₹120) and dividends (a share of profits paid in cash).",
      "In India, shares are traded on the NSE and BSE. Most retail trading now happens electronically through brokers like Zerodha or Groww. The benchmark indices are the Nifty 50 (NSE) and Sensex (BSE).",
    ],
    quiz: {
      q: "You own 10 shares of a company with 100 total shares. What fraction of the company do you own?",
      options: ["10%", "1%", "100%"],
      answer: 0,
    },
  },
  {
    id: "order-types",
    level: "Beginner",
    title: "Market, Limit and Stop orders",
    body: [
      "A MARKET order buys or sells immediately at whatever price is currently available. It guarantees execution but not price.",
      "A LIMIT order executes only at your price or better. It guarantees price but not execution — if the market never reaches your limit, the order sits unfilled.",
      "A STOP-LOSS (SL-M) order waits until price touches your trigger, then becomes a market order. A STOP-LIMIT (SL) becomes a limit order instead, protecting you from terrible fills but risking non-execution in fast crashes.",
      "Try each type in the Trade tab: place a limit buy well below the current price, watch it stay OPEN, then modify or cancel it from the Orders tab.",
    ],
    quiz: {
      q: "You want to buy only if the price drops to ₹95, currently trading at ₹100. Which order?",
      options: ["Market order", "Limit buy at ₹95", "Market sell"],
      answer: 1,
    },
  },
  {
    id: "bid-ask",
    level: "Beginner",
    title: "Bid, Ask and the Spread",
    body: [
      "The BID is the highest price buyers are willing to pay. The ASK is the lowest price sellers will accept. The gap between them is the SPREAD.",
      "When you buy at market, you pay the ask. When you sell at market, you receive the bid. That spread is an invisible cost on every round trip.",
      "Liquid stocks (RELIANCE, TCS, HDFCBANK) have spreads of a few paise. Illiquid small-caps can have spreads of several rupees — a real cost to factor in. Check the Market Depth panel on the Trade page.",
    ],
    quiz: {
      q: "Bid is ₹99.90, Ask is ₹100.00. You place a market BUY. Roughly what do you pay?",
      options: ["₹99.90", "₹100.00", "₹99.95"],
      answer: 1,
    },
  },
  {
    id: "pnl-math",
    level: "Intermediate",
    title: "How P&L is actually calculated",
    body: [
      "When you BUY, your cash decreases by (price x quantity + charges). Your holding's average price updates as a weighted average: newAvg = (oldQty x oldAvg + qty x price) / totalQty.",
      "When you SELL, cash increases by (price x quantity - charges). Realized P&L = (sellPrice - avgPrice) x qty. This realized profit is locked in; unrealized P&L on remaining shares keeps changing with the market.",
      "This simulator applies real Indian charges: STT (0.025% on sells), exchange transaction fees, GST, SEBI fees and stamp duty. Small频繁 trades leak money to charges — a lesson every trader learns.",
    ],
    quiz: {
      q: "You buy 10 shares @ ₹100 (avg ₹100), then 10 more @ ₹120. What is your new average price?",
      options: ["₹110", "₹120", "₹100"],
      answer: 0,
    },
  },
  {
    id: "risk",
    level: "Intermediate",
    title: "Position sizing and risk",
    body: [
      "Professional traders think in terms of risk per trade, not profit per trade. A common rule: never risk more than 1-2% of your capital on a single idea.",
      "If you have ₹1,00,000 and risk 1% (₹1,000) per trade with a ₹5 stop-loss distance, you can buy only 200 shares — regardless of how excited you are.",
      "Drawdown measures how far your account fell from its peak. Recovering from a 50% drawdown requires a 100% gain. This is why professionals cap risk first and chase profits second. Watch your Max Drawdown in the Analytics tab.",
    ],
    quiz: {
      q: "Capital ₹1,00,000, risk 2% per trade, stop-loss ₹10 below entry. Max position size?",
      options: ["200 shares", "2000 shares", "20 shares"],
      answer: 0,
    },
  },
  {
    id: "derivatives",
    level: "Advanced",
    title: "Futures and Options basics",
    body: [
      "A FUTURE is a contract to buy/sell an underlying at a fixed price on a fixed date. Both buyer and seller have obligations. Leverage is high: you control ₹5 lakh of stock with ~₹1 lakh margin.",
      "An OPTION gives the RIGHT (not obligation) to buy (CALL) or sell (PUT) at a strike price. Option buyers pay a premium; sellers collect it but carry larger risk.",
      "Option prices are driven by the underlying (delta), time decay (theta), volatility (vega) and interest rates (rho). Most retail option buyers lose money because theta works against them daily.",
      "Use the F&O Lab tab to explore option chains, see model prices and view payoff diagrams before risking virtual capital.",
    ],
    quiz: {
      q: "You BUY a call option. What is your maximum loss?",
      options: ["Unlimited", "The premium you paid", "Strike x lot size"],
      answer: 1,
    },
  },
];

export function LearnPage() {
  const [openId, setOpenId] = useState<string | null>(LESSONS[0].id);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const completed = Object.keys(answers).length;
  const score = Object.entries(answers).filter(([id, a]) => LESSONS.find((l) => l.id === id)?.quiz.answer === a).length;

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center gap-2">
        <GraduationCap className="w-5 h-5 text-accent-primary" />
        <h1 className="text-xl font-bold">Learning Centre</h1>
      </div>
      <div className="card p-3 flex items-center gap-4 text-sm">
        <span className="text-slate-500 dark:text-slate-400">Progress</span>
        <div className="flex-1 h-2 bg-panel-light dark:bg-surface-dark rounded overflow-hidden">
          <div className="h-full bg-accent-primary transition-all" style={{ width: `${(completed / LESSONS.length) * 100}%` }} />
        </div>
        <span className="font-mono text-xs">{score}/{LESSONS.length} correct</span>
      </div>

      {LESSONS.map((lesson) => {
        const open = openId === lesson.id;
        const picked = answers[lesson.id];
        return (
          <div key={lesson.id} className="card">
            <button
              className="w-full flex items-center justify-between px-4 py-3 text-left"
              onClick={() => setOpenId(open ? null : lesson.id)}
            >
              <div className="flex items-center gap-3">
                <span className={`badge text-[10px] ${
                  lesson.level === "Beginner" ? "bg-gain/10 text-gain" :
                  lesson.level === "Intermediate" ? "bg-accent-warning/10 text-accent-warning" :
                  "bg-loss/10 text-loss"
                }`}>{lesson.level}</span>
                <span className="font-medium text-sm">{lesson.title}</span>
              </div>
              <span className="text-slate-400">{open ? "−" : "+"}</span>
            </button>
            {open && (
              <div className="px-4 pb-4 space-y-3 border-t border-border-light dark:border-border-dark pt-3">
                {lesson.body.map((p, i) => (
                  <p key={i} className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{p}</p>
                ))}
                <div className="bg-panel-light dark:bg-surface-dark rounded-md p-3 space-y-2">
                  <p className="text-sm font-medium">{lesson.quiz.q}</p>
                  {lesson.quiz.options.map((opt, i) => {
                    const isPicked = picked === i;
                    const isCorrect = i === lesson.quiz.answer;
                    let cls = "border-border-light dark:border-border-dark hover:border-accent-primary";
                    if (picked != null) {
                      if (isCorrect) cls = "border-gain bg-gain/10";
                      else if (isPicked) cls = "border-loss bg-loss/10";
                      else cls = "border-border-light dark:border-border-dark opacity-60";
                    }
                    return (
                      <button
                        key={i}
                        disabled={picked != null}
                        onClick={() => setAnswers((prev) => ({ ...prev, [lesson.id]: i }))}
                        className={`w-full text-left text-sm px-3 py-2 rounded border transition-colors flex items-center justify-between ${cls}`}
                      >
                        {opt}
                        {picked != null && isCorrect && <CheckCircle2 className="w-4 h-4 text-gain" />}
                        {picked != null && isPicked && !isCorrect && <XCircle className="w-4 h-4 text-loss" />}
                      </button>
                    );
                  })}
                  {picked != null && (
                    <p className={`text-xs ${picked === lesson.quiz.answer ? "text-gain" : "text-loss"}`}>
                      {picked === lesson.quiz.answer ? "Correct!" : `Not quite - the correct answer is: ${lesson.quiz.options[lesson.quiz.answer]}`}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
