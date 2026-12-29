import { Activity, LineChart, Wallet, BookOpen, GraduationCap, Newspaper, BarChart3, Search, Sun, Moon, Layers, ScrollText } from "lucide-react";
import { useTheme, useMarketClock } from "@/hooks/useTheme";
import { getMarketStatus } from "@/lib/market";
import { DataQualityBadge } from "./DataQualityBadge";
import { GlobalSearch } from "./GlobalSearch";
import { useState } from "react";

export type PageId =
  | "dashboard" | "trade" | "portfolio" | "orders" | "watchlist"
  | "analytics" | "fno" | "journal" | "learn" | "news" | "settings";

const NAV: Array<{ id: PageId; label: string; icon: typeof Activity }> = [
  { id: "dashboard", label: "Dashboard", icon: Activity },
  { id: "trade", label: "Trade", icon: LineChart },
  { id: "portfolio", label: "Portfolio", icon: Wallet },
  { id: "orders", label: "Orders", icon: Layers },
  { id: "watchlist", label: "Watchlist", icon: BarChart3 },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "fno", label: "F&O Lab", icon: Layers },
  { id: "journal", label: "Journal", icon: ScrollText },
  { id: "learn", label: "Learn", icon: GraduationCap },
  { id: "news", label: "News", icon: Newspaper },
  { id: "settings", label: "Settings", icon: BookOpen },
];

export function Layout({
  page,
  setPage,
  children,
}: {
  page: PageId;
  setPage: (p: PageId) => void;
  children: React.ReactNode;
}) {
  const { dark, toggle } = useTheme();
  const now = useMarketClock();
  const market = getMarketStatus(now);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-border-light dark:border-border-dark bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur">
        <div className="flex items-center gap-3 px-4 py-2.5">
          <button className="md:hidden p-2" onClick={() => setMobileNavOpen(!mobileNavOpen)}>
            <Activity className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-accent-primary flex items-center justify-center">
              <span className="text-white font-bold text-sm">₹</span>
            </div>
            <span className="font-bold text-sm md:text-base hidden sm:block">Indian Stock Market Pro</span>
            <span className="badge bg-panel-light dark:bg-panel-dark text-slate-500 dark:text-slate-400 hidden lg:block text-[10px]">SIMULATOR - VIRTUAL MONEY ONLY</span>
          </div>

          <div className="flex-1 max-w-md mx-auto hidden md:block">
            <GlobalSearch />
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <DataQualityBadge />
            <div className="hidden sm:flex items-center gap-2">
              <span
                className={`badge ${
                  market.status === "OPEN" ? "bg-gain/10 text-gain" : "bg-loss/10 text-loss"
                }`}
              >
                {market.label}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{market.istTime} IST</span>
            </div>
            <button onClick={toggle} className="p-2 rounded-md hover:bg-panel-light dark:hover:bg-panel-dark" title="Toggle theme">
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <div className="md:hidden px-4 pb-2">
          <GlobalSearch />
        </div>
      </header>

      <div className="flex flex-1">
        <nav
          className={`${
            mobileNavOpen ? "block" : "hidden"
          } md:block fixed md:sticky top-[52px] md:top-0 left-0 w-52 h-[calc(100vh-52px)] z-30 bg-surface-light dark:bg-surface-dark border-r border-border-light dark:border-border-dark overflow-y-auto`}
        >
          <div className="p-2 space-y-0.5">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setPage(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
                    page === item.id
                      ? "bg-accent-primary/10 text-accent-primary font-medium"
                      : "text-slate-600 dark:text-slate-300 hover:bg-panel-light dark:hover:bg-panel-dark"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>

        <main className="flex-1 p-4 min-w-0">{children}</main>
      </div>
    </div>
  );
}
