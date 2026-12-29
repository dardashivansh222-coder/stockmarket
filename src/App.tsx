import { useEffect, useState } from "react";
import { Layout, type PageId } from "@/components/Layout";
import { store } from "@/lib/tradingStore";
import { fetchQuotes } from "@/lib/marketData";
import { supabase } from "@/lib/supabase";
import type { Instrument } from "@/lib/types";
import { DashboardPage } from "@/pages/DashboardPage";
import { TradePage } from "@/pages/TradePage";
import { PortfolioPage } from "@/pages/PortfolioPage";
import { OrdersPage } from "@/pages/OrdersPage";
import { WatchlistPage } from "@/pages/WatchlistPage";
import { AnalyticsPage } from "@/pages/AnalyticsPage";
import { FnoPage } from "@/pages/FnoPage";
import { JournalPage } from "@/pages/JournalPage";
import { LearnPage } from "@/pages/LearnPage";
import { NewsPage } from "@/pages/NewsPage";
import { SettingsPage } from "@/pages/SettingsPage";

export default function App() {
  const [page, setPage] = useState<PageId>("dashboard");
  const [, force] = useState(0);
  const [instruments, setInstruments] = useState<Instrument[]>([]);

  useEffect(() => {
    document.documentElement.classList.add("dark");
    store.init().then(() => force((n) => n + 1));
    void loadInstruments();
    const t = setInterval(() => void refreshQuotes(), 30000);
    return () => clearInterval(t);
  }, []);

  async function loadInstruments() {
    const { data } = await supabase.from("instruments").select("*");
    const list = (data ?? []) as Instrument[];
    setInstruments(list);
    if (list.length > 0) await refreshQuotes(list);
  }

  async function refreshQuotes(list?: Instrument[]) {
    const targets = list ?? instruments;
    if (targets.length === 0) return;
    const quotes = await fetchQuotes(targets);
    store.setQuotes(quotes);
  }

  useEffect(() => {
    const handler = (e: Event) => {
      const symbol = (e as CustomEvent<string>).detail;
      setPage("trade");
      window.dispatchEvent(new CustomEvent("trade-symbol", { detail: symbol }));
    };
    window.addEventListener("open-symbol", handler);
    return () => window.removeEventListener("open-symbol", handler);
  }, []);

  return (
    <Layout page={page} setPage={setPage}>
      {page === "dashboard" && <DashboardPage instruments={instruments} onRefresh={() => refreshQuotes()} />}
      {page === "trade" && <TradePage instruments={instruments} />}
      {page === "portfolio" && <PortfolioPage />}
      {page === "orders" && <OrdersPage />}
      {page === "watchlist" && <WatchlistPage />}
      {page === "analytics" && <AnalyticsPage />}
      {page === "fno" && <FnoPage />}
      {page === "journal" && <JournalPage />}
      {page === "learn" && <LearnPage />}
      {page === "news" && <NewsPage />}
      {page === "settings" && <SettingsPage />}
    </Layout>
  );
}
