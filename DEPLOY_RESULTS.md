# Deploy the results dashboard

The dashboard reads `asset_metrics` and `pair_metrics` from the compact
results database. It displays historical January–March 2026 analytics.

1. Create an empty Neon PostgreSQL database and import
   `Pipeline/crypto_results_2026.sql.gz` from the local workspace. Decompress it
   and import it with PostgreSQL's `psql` using `ON_ERROR_STOP=1`. The export
   is excluded from the deployment branch.
2. Deploy the FastAPI service on Render using `render.yaml`. Set
   `RESULTS_DATABASE_URL` to the Neon connection string with SSL enabled.
   Set `CORS_ORIGINS` to a JSON list containing the Vercel site origin.
3. Deploy `Frontend` on Vercel and set `NEXT_PUBLIC_API_URL` to the Render
   HTTPS service URL. Redeploy the frontend after changing this variable.
4. Open the Vercel site's `/charts` page and verify the period and asset
   selectors, metrics, and correlation heatmap. Check Render's `/health`
   endpoint and `/results/dashboard?period=2026-Q1`.

Keep the Neon connection string in Render's server environment only. The
legacy candle endpoints require separate DB settings if you intend to use them.
The Render free service may sleep during inactivity.
