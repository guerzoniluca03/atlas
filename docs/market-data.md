# Market data

`/api/markets` retrieves daily Brent, WTI and Henry Hub spot observations directly from EIA's published daily history tables. FRED's CSV download is a fallback. DBnomics was removed because the former endpoints returned 404.

The EIA parser checks the requested benchmark, units, weekday columns, numeric values and week-start dates. Blank holiday cells retain their position. FRED must return matching CSV headers and dated numeric observations; an HTML maintenance page, even with HTTP 200, is rejected. Negative and zero prices are valid observations. Future dates are excluded and six years of history are retained.

Requests are coalesced within each warm server instance. Successful retrievals are cached for 30 minutes; failures for 30 seconds. If a refresh fails, last-good observations are retained in that same instance and labeled stale, preserving their original retrieval timestamp. This cache is not durable across server restarts. Cold instances can still show unavailable data if both providers fail.

The terminal shows observation date, retrieval date, source link, delayed-publication warnings and per-series errors, including errors on cached data. Retry fetches the endpoint again, respecting its cache. This is historical spot data, not live futures. Equity buttons remain research links and do not promise connected quotes.

Run `npx tsx tests/market-data.test.ts` for validation, fallback and cache tests. CI runs these alongside existing map checks, TypeScript and the production build. For a live-data check, fetch each URL in `marketSeries` and pass its body to `parseEIA`; do not convert failures into demo prices.
