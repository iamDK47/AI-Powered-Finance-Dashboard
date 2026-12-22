"use client";

import { useEffect, useMemo, useState } from "react";
import { CorrelationHeatmap } from "@/components/CorrelationHeatmap";
import { PctChangeLines } from "@/components/PctChangeLines";
import { VolatilityChart } from "@/components/VolatilityChart";
import { getResults } from "@/lib/api";
import { ResultsDashboard } from "@/types";

function number(value: number | null | undefined, suffix = "") {
  return value == null ? "—" : `${value.toFixed(2)}${suffix}`;
}

function periodName(period: string) {
  if (period.endsWith("Q1")) return `Q1 ${period.slice(0, 4)}`;
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${period}-01T00:00:00Z`));
}

export default function ChartsPage() {
  const [period, setPeriod] = useState("2026-Q1");
  const [ticker, setTicker] = useState("BTCUSDT");
  const [data, setData] = useState<ResultsDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = { cancelled: false };
    setLoading(true);
    setError("");
    getResults(period, ticker).then(result => {
      if (!controller.cancelled) setData(result);
    }).catch(() => {
      if (!controller.cancelled) setError("Results could not be loaded. Please try again shortly.");
    }).finally(() => {
      if (!controller.cancelled) setLoading(false);
    });
    return () => { controller.cancelled = true; };
  }, [period, ticker]);

  const performance = useMemo(() => (data?.months ?? []).map(month => {
    const point: { date: string; [key: string]: string | number } = { date: month };
    data?.monthly.filter(row => row.period === month).forEach(row => {
      if (row.return_pct !== null) point[row.ticker] = row.return_pct;
    });
    return point;
  }), [data]);
  const volatility = useMemo(() => (data?.months ?? []).flatMap(month => {
    const row = data?.monthly.find(item => item.period === month && item.ticker === data.selected);
    return row?.hourly_volatility_pct == null ? [] : [{ date: month, volatility: row.hourly_volatility_pct }];
  }), [data]);
  const asset = data?.assets.find(item => item.ticker === data.selected);
  const periods = [...(data?.periods ?? ["2026-Q1", "2026-01", "2026-02", "2026-03"])]
    .sort((a, b) => Number(b.endsWith("Q1")) - Number(a.endsWith("Q1")) || a.localeCompare(b));

  return <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <p className="text-sm font-medium uppercase tracking-widest text-accent">Market research</p>
        <h1 className="mt-2 text-3xl font-semibold">Crypto analytics</h1>
        <p className="mt-2 text-sm text-muted">Historical Binance spot data · hourly candles · UTC</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="text-sm text-muted">Period
          <select value={period} onChange={e => setPeriod(e.target.value)}
            className="mt-1 block rounded-md border border-line bg-surface px-3 py-2 text-foreground">
            {periods.map(p => <option key={p} value={p}>{periodName(p)}</option>)}
          </select>
        </label>
        <label className="text-sm text-muted">Asset
          <select value={ticker} onChange={e => setTicker(e.target.value)}
            className="mt-1 block rounded-md border border-line bg-surface px-3 py-2 text-foreground">
            {(data?.assets ?? [{ ticker: "BTCUSDT" }]).map(a => <option key={a.ticker} value={a.ticker}>{a.ticker}</option>)}
          </select>
        </label>
      </div>
    </div>
    {error && <div role="alert" className="mt-6 rounded-lg border border-negative/40 bg-negative/10 p-4 text-sm text-negative">{error}</div>}
    {!data && loading && <p className="py-16 text-muted">Loading analytics…</p>}
    {data && asset && <div className={`mt-8 space-y-5 ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {[
          ["Period return", number(asset.return_pct, "%")],
          ["Hourly volatility", number(asset.hourly_volatility_pct, "%")],
          ["Annualized volatility", number(asset.annual_volatility_pct, "%")],
          ["Maximum drawdown", number(asset.max_drawdown_pct, "%")],
          ["BTC correlation", number(asset.btc_correlation)],
          ["BTC beta", number(asset.btc_beta)],
        ].map(([label, value]) => <article key={label} className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <p className="text-xs text-muted">{label}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
        </article>)}
      </div>
      <section className="rounded-xl border border-line bg-surface p-5">
        <h2 className="font-semibold">Monthly returns</h2>
        <p className="mt-1 text-xs text-muted">Each month’s return for the comparison assets.</p>
        <PctChangeLines data={performance} tickers={data.comparison} />
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="font-semibold">Hourly volatility · {data.selected}</h2>
          <p className="mt-1 text-xs text-muted">Standard deviation of hourly returns, by month (%).</p>
          <VolatilityChart data={volatility} />
        </section>
        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="font-semibold">Return correlation</h2>
          <p className="mt-1 text-xs text-muted">Hourly Pearson correlation · {periodName(data.period)}</p>
          <div className="mt-4"><CorrelationHeatmap matrix={{ tickers: data.comparison, values: data.correlation }} /></div>
        </section>
      </div>
      <p className="text-xs text-muted">{data.selected} · {asset.candle_count.toLocaleString()} candles · {asset.return_count.toLocaleString()} hourly returns. Missing observations are excluded.</p>
    </div>}
  </div>;
}
