# ATLAS v0.1 — Geopolitical Intelligence Terminal

A working Next.js dashboard prototype featuring a dark UI, interactive map, sample incident feed, category filters, text search, and incident dossiers. All incidents are **synthetic demonstration data**.

## Requirements
Node.js 20.9+ and npm.

## Run
```bash
npm install
npm run dev
```
Open http://localhost:3000.

## Validate
```bash
npm run build
```

## Next steps
1. Add country dossier pages and charts.
2. Create Supabase schema for sources, events, entities and audit trails.
3. Ingest properly licensed/public feeds with source links and timestamps.
4. Add deduplication, confidence labeling, and human review.
5. Deploy to Vercel.

## Notes
Map tiles require an internet connection. No API keys are needed for the prototype. Do not treat sample incidents as factual.
