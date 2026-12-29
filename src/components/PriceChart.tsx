import { useEffect, useRef, useState } from "react";
import { createChart, type IChartApi, type ISeriesApi, type Time } from "lightweight-charts";
import type { Candle } from "@/lib/types";
import { fetchCandles } from "@/lib/marketData";

export type ChartInterval = "1m" | "5m" | "15m" | "30m" | "1h" | "1d" | "1wk";

const INTERVAL_CONFIG: Record<ChartInterval, { yahooInterval: string; range: string; label: string }> = {
  "1m": { yahooInterval: "1m", range: "1d", label: "1 min" },
  "5m": { yahooInterval: "5m", range: "5d", label: "5 min" },
  "15m": { yahooInterval: "15m", range: "1mo", label: "15 min" },
  "30m": { yahooInterval: "30m", range: "1mo", label: "30 min" },
  "1h": { yahooInterval: "60m", range: "3mo", label: "1 hour" },
  "1d": { yahooInterval: "1d", range: "1y", label: "1 day" },
  "1wk": { yahooInterval: "1wk", range: "5y", label: "1 week" },
};

export type IndicatorKey = "SMA" | "EMA" | "RSI" | "MACD" | "BB" | "VWAP";

interface Props {
  yahooSymbol: string;
  height?: number;
}

export function PriceChart({ yahooSymbol, height = 400 }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeries = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volumeSeries = useRef<ISeriesApi<"Histogram"> | null>(null);
  const overlaySeries = useRef<ISeriesApi<"Line">[]>([]);
  const [interval, setInterval] = useState<ChartInterval>("1d");
  const [indicators, setIndicators] = useState<Set<IndicatorKey>>(new Set(["SMA"]));
  const [candles, setCandles] = useState<Candle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const dark = document.documentElement.classList.contains("dark");
    const chart = createChart(containerRef.current, {
      height,
      layout: {
        background: { color: "transparent" },
        textColor: dark ? "#8b949e" : "#475569",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: dark ? "#21262d" : "#f1f5f9" },
        horzLines: { color: dark ? "#21262d" : "#f1f5f9" },
      },
      crosshair: { mode: 0 },
      rightPriceScale: { borderColor: dark ? "#30363d" : "#e2e8f0" },
      timeScale: { borderColor: dark ? "#30363d" : "#e2e8f0", timeVisible: true, secondsVisible: false },
    });
    chartRef.current = chart;
    candleSeries.current = chart.addCandlestickSeries({
      upColor: "#16c784",
      downColor: "#ea3943",
      borderUpColor: "#16c784",
      borderDownColor: "#ea3943",
      wickUpColor: "#16c784",
      wickDownColor: "#ea3943",
    });
    volumeSeries.current = chart.addHistogramSeries({
      priceFormat: { type: "volume" },
      priceScaleId: "",
    });
    volumeSeries.current.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });

    const resizeObserver = new ResizeObserver(() => {
      if (containerRef.current) chart.applyOptions({ width: containerRef.current.clientWidth });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      candleSeries.current = null;
      volumeSeries.current = null;
      overlaySeries.current = [];
    };
  }, [height]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchCandles(yahooSymbol, INTERVAL_CONFIG[interval].range, INTERVAL_CONFIG[interval].yahooInterval)
      .then((data) => {
        if (cancelled) return;
        setCandles(data);
        if (data.length === 0) setError("No historical data available for this interval");
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load chart data");
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [yahooSymbol, interval]);

  useEffect(() => {
    if (!candleSeries.current || !volumeSeries.current || candles.length === 0) return;
    candleSeries.current.setData(
      candles.map((c) => ({
        time: c.time as Time,
        open: c.open, high: c.high, low: c.low, close: c.close,
      }))
    );
    volumeSeries.current.setData(
      candles.map((c) => ({
        time: c.time as Time,
        value: c.volume,
        color: c.close >= c.open ? "rgba(22,199,132,0.4)" : "rgba(234,57,67,0.4)",
      }))
    );
  }, [candles]);

  // Recompute and re-draw indicator overlays whenever they change
  useEffect(() => {
    if (!chartRef.current || candles.length === 0) return;
    overlaySeries.current.forEach((s) => chartRef.current?.removeSeries(s));
    overlaySeries.current = [];
    const dark = document.documentElement.classList.contains("dark");

    const addLine = (data: { time: Time; value: number }[], color: string, title: string) => {
      const s = chartRef.current!.addLineSeries({ color, lineWidth: 1, title, priceLineVisible: false, lastValueVisible: false });
      s.setData(data);
      overlaySeries.current.push(s);
    };

    const closes = candles.map((c) => c.close);
    const times = candles.map((c) => c.time as Time);

    if (indicators.has("SMA")) addLine(calcSMA(closes, times, 20), "#0ea5e9", "SMA 20");
    if (indicators.has("EMA")) addLine(calcEMA(closes, times, 20), "#a855f7", "EMA 20");
    if (indicators.has("BB")) {
      const { upper, lower } = calcBollinger(closes, times, 20, 2);
      addLine(upper, "#f59e0b", "BB Upper");
      addLine(lower, "#f59e0b", "BB Lower");
    }
    if (indicators.has("VWAP")) addLine(calcVWAP(candles, times), "#06b6d4", "VWAP");
    if (indicators.has("RSI") || indicators.has("MACD")) {
      // RSI/MACD need separate panes; simplified: draw RSI scaled in a bottom margin series
      if (indicators.has("RSI")) {
        const rsi = calcRSI(closes, 14);
        const rsiData = times.slice(14).map((t, i) => ({ time: t, value: rsi[i] }));
        addLine(rsiData, "#eab308", "RSI 14");
      }
      if (indicators.has("MACD")) {
        const macd = calcMACD(closes);
        const macdData = times.slice(26).map((t, i) => ({ time: t, value: macd.macd[i] }));
        addLine(macdData, "#22d3ee", "MACD");
        const signalData = times.slice(26).map((t, i) => ({ time: t, value: macd.signal[i] }));
        addLine(signalData, "#f472b6", "Signal");
      }
    }
  }, [indicators, candles]);

  const toggleIndicator = (k: IndicatorKey) => {
    setIndicators((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k); else next.add(k);
      return next;
    });
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5 mb-2">
        {(Object.keys(INTERVAL_CONFIG) as ChartInterval[]).map((k) => (
          <button
            key={k}
            onClick={() => setInterval(k)}
            className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
              interval === k ? "bg-accent-primary text-white" : "hover:bg-panel-light dark:hover:bg-panel-dark"
            }`}
          >
            {INTERVAL_CONFIG[k].label}
          </button>
        ))}
        <div className="w-px h-5 bg-border-light dark:bg-border-dark mx-1" />
        {(["SMA", "EMA", "BB", "VWAP", "RSI", "MACD"] as IndicatorKey[]).map((k) => (
          <button
            key={k}
            onClick={() => toggleIndicator(k)}
            className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
              indicators.has(k) ? "bg-accent-primary/15 text-accent-primary" : "hover:bg-panel-light dark:hover:bg-panel-dark text-slate-500"
            }`}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="relative">
        {loading && <div className="absolute inset-0 flex items-center justify-center bg-surface-light/50 dark:bg-surface-dark/50 z-10 text-sm text-slate-400">Loading chart...</div>}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface-light/80 dark:bg-surface-dark/80 z-10 text-sm">
            <span className="text-loss font-medium">Chart data unavailable</span>
            <span className="text-slate-400 text-xs mt-1">{error}</span>
          </div>
        )}
        <div ref={containerRef} />
      </div>
    </div>
  );
}

function calcSMA(closes: number[], times: Time[], period: number) {
  const out: { time: Time; value: number }[] = [];
  for (let i = period - 1; i < closes.length; i++) {
    const slice = closes.slice(i - period + 1, i + 1);
    out.push({ time: times[i], value: slice.reduce((a, b) => a + b, 0) / period });
  }
  return out;
}

function calcEMA(closes: number[], times: Time[], period: number) {
  const out: { time: Time; value: number }[] = [];
  const k = 2 / (period + 1);
  let ema = closes[0];
  out.push({ time: times[0], value: ema });
  for (let i = 1; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k);
    out.push({ time: times[i], value: ema });
  }
  return out;
}

function calcBollinger(closes: number[], times: Time[], period: number, mult: number) {
  const upper: { time: Time; value: number }[] = [];
  const lower: { time: Time; value: number }[] = [];
  for (let i = period - 1; i < closes.length; i++) {
    const slice = closes.slice(i - period + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const sd = Math.sqrt(slice.reduce((a, b) => a + (b - mean) ** 2, 0) / period);
    upper.push({ time: times[i], value: mean + mult * sd });
    lower.push({ time: times[i], value: mean - mult * sd });
  }
  return { upper, lower };
}

function calcVWAP(candles: Candle[], times: Time[]) {
  let cumPV = 0, cumV = 0;
  const out: { time: Time; value: number }[] = [];
  for (let i = 0; i < candles.length; i++) {
    const typical = (candles[i].high + candles[i].low + candles[i].close) / 3;
    const v = candles[i].volume || 1;
    cumPV += typical * v;
    cumV += v;
    out.push({ time: times[i], value: cumPV / cumV });
  }
  return out;
}

function calcRSI(closes: number[], period: number) {
  const gains: number[] = [0];
  const losses: number[] = [0];
  for (let i = 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    gains.push(Math.max(diff, 0));
    losses.push(Math.max(-diff, 0));
  }
  const out: number[] = [];
  for (let i = period; i < closes.length; i++) {
    const avgGain = gains.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
    const avgLoss = losses.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    out.push(100 - 100 / (1 + rs));
  }
  return out;
}

function calcMACD(closes: number[]) {
  const k = 2 / 13, d = 2 / 27;
  let ema12 = closes[0], ema26 = closes[0];
  const macdLine: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    ema12 = closes[i] * k + ema12 * (1 - k);
    ema26 = closes[i] * d + ema26 * (1 - d);
    macdLine.push(ema12 - ema26);
  }
  let signal = macdLine[0] ?? 0;
  const signalLine = macdLine.map((m, i) => (i === 0 ? m : (signal = m * 0.2 + signal * 0.8)));
  return { macd: macdLine, signal: signalLine };
}
