import { RefreshCw, Wifi, WifiOff, Clock } from "lucide-react";
import { onStatusChange, type DataQuality } from "@/lib/marketData";
import { useEffect, useState } from "react";

const QUALITY_STYLES: Record<DataQuality, { color: string; icon: typeof Wifi; label: string }> = {
  LIVE: { color: "text-gain", icon: Wifi, label: "Live" },
  DELAYED: { color: "text-accent-warning", icon: Clock, label: "Delayed / Near-live" },
  HISTORICAL: { color: "text-accent-primary", icon: Clock, label: "Historical" },
  UNAVAILABLE: { color: "text-loss", icon: WifiOff, label: "Data Unavailable" },
};

export function DataQualityBadge() {
  const [state, setState] = useState<{ quality: DataQuality; lastUpdate: number | null; message: string } | null>(null);

  useEffect(() => {
    const unsub = onStatusChange((s) => setState(s));
    return () => { unsub(); };
  }, []);

  if (!state) return null;
  const style = QUALITY_STYLES[state.quality];
  const Icon = style.icon;
  return (
    <div className="flex items-center gap-1.5" title={state.message}>
      <Icon className={`w-3.5 h-3.5 ${style.color}`} />
      <span className={`text-xs font-medium ${style.color}`}>{style.label}</span>
    </div>
  );
}

export function RefreshButton({ onClick, loading }: { onClick: () => void; loading?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className="p-2 rounded-md hover:bg-panel-light dark:hover:bg-surface-dark transition-colors disabled:opacity-50"
      title="Refresh data"
    >
      <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
    </button>
  );
}
