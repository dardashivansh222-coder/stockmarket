import { useEffect, useState } from "react";
import { fetchNews } from "@/lib/marketData";
import { Newspaper, RefreshCw, ExternalLink } from "lucide-react";

const TOPICS = [
  { label: "Market", q: "indian stock market nifty sensex" },
  { label: "Economy", q: "RBI india economy" },
  { label: "Earnings", q: "india corporate earnings results" },
  { label: "Dividends", q: "indian stocks dividend announcement" },
  { label: "IPO", q: "india IPO listing" },
];

export function NewsPage() {
  const [topic, setTopic] = useState(TOPICS[0]);
  const [items, setItems] = useState<Array<{ title: string; publisher: string; link: string; publishedAt: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    fetchNews(topic.q)
      .then((n) => {
        if (cancelled) return;
        setItems(n);
        if (n.length === 0) setError(true);
      })
      .catch(() => !cancelled && setError(true))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [topic]);

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Newspaper className="w-5 h-5 text-accent-primary" />
          <h1 className="text-xl font-bold">Market News</h1>
        </div>
        <RefreshCw className={`w-4 h-4 text-slate-400 ${loading ? "animate-spin" : ""}`} />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TOPICS.map((t) => (
          <button
            key={t.label}
            onClick={() => setTopic(t)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              topic.label === t.label ? "bg-accent-primary text-white" : "hover:bg-panel-light dark:hover:bg-panel-dark"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="card p-4 text-sm text-slate-400">
          News feed unavailable right now. The upstream provider may be rate-limiting or temporarily down — try another topic or refresh later.
        </div>
      )}

      <div className="space-y-2">
        {items.map((n, i) => (
          <a key={i} href={n.link} target="_blank" rel="noreferrer" className="card p-4 flex items-start justify-between gap-3 hover:border-accent-primary/50 transition-colors">
            <div className="min-w-0">
              <div className="text-sm font-medium leading-snug">{n.title}</div>
              <div className="text-xs text-slate-400 mt-1.5">
                {n.publisher}
                {n.publishedAt ? ` - ${new Date(n.publishedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}` : ""}
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
          </a>
        ))}
      </div>

      <p className="text-xs text-slate-400">
        Headlines are sourced via a public finance news aggregator through our server-side function. Corporate
        actions (dividends, splits, bonus issues, earnings calendars) require the exchange's licensed corporate
        filings feed and are not available from free sources — this section shows the news available from
        legitimate free endpoints only.
      </p>
    </div>
  );
}
