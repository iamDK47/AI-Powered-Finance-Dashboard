"""Read precomputed hourly analytics from the compact results database."""
from fastapi import APIRouter, Depends, HTTPException, Query
from psycopg2.extras import RealDictCursor

from app.api.database.connection import get_results_db

router = APIRouter(prefix="/results", tags=["results"])


@router.get("/dashboard")
def dashboard(
    period: str = Query("2026-Q1", pattern=r"^\d{4}-(0[1-3]|Q1)$"),
    ticker: str | None = Query(None, max_length=64),
    connection=Depends(get_results_db),
):
    with connection.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute("SELECT DISTINCT period FROM asset_metrics ORDER BY period")
        periods = [row["period"] for row in cur.fetchall()]
        if period not in periods:
            raise HTTPException(status_code=404, detail="Period not found")
        cur.execute("""SELECT ticker, candle_count, return_count, return_pct,
            hourly_volatility_pct, annual_volatility_pct, max_drawdown_pct,
            quote_volume, btc_correlation, btc_beta
            FROM asset_metrics WHERE period=%s
            ORDER BY quote_volume DESC NULLS LAST, ticker""", (period,))
        assets = [dict(row) for row in cur.fetchall()]
        if not assets:
            raise HTTPException(status_code=404, detail="No assets for period")
        symbols = [asset["ticker"] for asset in assets]
        selected = ticker.upper() if ticker else (
            "BTCUSDT" if "BTCUSDT" in symbols else symbols[0]
        )
        if selected not in symbols:
            raise HTTPException(status_code=404, detail="Ticker not found for period")
        comparison = symbols[:8]
        if selected not in comparison:
            comparison[-1] = selected
        months = [f"{period[:4]}-{month:02}" for month in (1, 2, 3)]
        cur.execute("""SELECT period, ticker, return_pct, hourly_volatility_pct
            FROM asset_metrics WHERE period = ANY(%s) AND ticker = ANY(%s)""",
            (months, comparison))
        monthly = [dict(row) for row in cur.fetchall()]
        cur.execute("""SELECT ticker_a, ticker_b, correlation FROM pair_metrics
            WHERE period=%s AND ticker_a = ANY(%s) AND ticker_b = ANY(%s)""",
            (period, comparison, comparison))
        pairs = {}
        for row in cur.fetchall():
            pairs[(row["ticker_a"], row["ticker_b"])] = row["correlation"]
        matrix = [[pairs.get((a, b), pairs.get((b, a))) for b in comparison]
                  for a in comparison]
    return {"period": period, "periods": periods, "assets": assets,
            "selected": selected, "months": months, "monthly": monthly,
            "comparison": comparison, "correlation": matrix}
