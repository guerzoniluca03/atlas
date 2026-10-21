# Event Desk migration

Atlas hosts the supplied Event Desk UI at `/event-desk`, with source assets in `public/event-desk/` and links from navigation, home and Research. Its same-origin frame isolates the original styles and follows content height. It does not embed Claude's published viewer.

## What the ZIP included

The ZIP contains `index.html` and `refresh.txt` (a Python/yfinance refresh script). It contains no database records. Events, calculators, quotes, option chains, Brazil FX analysis, tracker records, theses and notes originally came from Claude's database APIs. Those records cannot be recovered from the exported HTML.

The Atlas adapter replaces that dependency with browser-local storage. Edits persist on that browser, including across same-origin tabs; there is no authenticated shared backend or cross-device synchronization. Export backups to move or preserve records. Browser storage can be cleared and has a quota. The UI reports save failures and does not claim successful remote sync.

## Import format

Ask Claude to export its actual database records as JSON (not the UI source):

```json
{
  "version": 1,
  "collections": {
    "events": {},
    "calcs": {},
    "chains": {},
    "market": {},
    "notes": {},
    "theses": {},
    "analysis": {}
  }
}
```

Each collection maps document IDs to their original document bodies. Important IDs: `market/quotes`, `analysis/brazil-fx`, `analysis/brazil-tracker`. Calculator IDs must match corresponding chains and linked event IDs. Import merges by ID; matching IDs are updated. Export a backup before importing. Files are processed on the browser and are not uploaded to a server.

The local importer limits file size to 5 MB and rejects unsafe object keys, executable URL schemes, malformed calculator outcomes and invalid option bid/ask rows. No default election odds or market prices are invented. Create calculators with user-entered spot assumptions; new outcomes start with explicitly labeled 50/50 input defaults and zero moves.

## Quotes and refresh

There is no scheduled equity/options refresh connected. Manual quote entry and imported quotes are explicitly labeled. Atlas's EIA commodity endpoint remains separate. The supplied Python script is retained in `scripts/event-desk-refresh.py` for optional manual use; it is not run or deployed as an automation. Install its listed dependencies yourself and use real exported inputs. Its output records must be converted to the import format above. Its manifest is not itself a database backup.

## Model limits

Calculations use the supplied payoff and Black–Scholes model, edited scenario probabilities and manually supplied or imported quotes. No broker execution or eligibility checks occur. Missing/zero spot and empty probability inputs block calculations. The summary includes cash as a candidate instead of automatically favoring a negative-EV position. Capital and chance-of-profit fields are model estimates, not verified broker requirements. The imported research is not independently fact-checked by this migration. The Atlas Brazil Election & EWZ Tracker is embedded directly in Event Desk’s Brazil tracker tab, using the same repository-owned assets as `/research/brazil`. It works without a Claude export. Additional imported `analysis/brazil-tracker` research appears below it when available. The embedded frame follows content height as filters and company details change.


## Country navigation

Selecting a supported country on the globe or in Country Intelligence opens a country workspace with Elections, News, Energy assets, Sanctions and Market exposure. The assets view filters the existing catalogue, including countries explicitly listed on cross-border assets. Empty coverage is not evidence of no infrastructure. Sanctions reporting is separate from verified legal restrictions; missing election briefings are explicitly unverified.

Brazil election research is reached from Brazil’s Elections section or the Brazil tracker tab in Event Desk. It is no longer a separate main navigation item or home/research spotlight. The legacy `/research/brazil` route remains available for existing links.

`/event-desk?country=Brazil&tab=tracker` opens the embedded tracker directly. `tab=events` opens the event list with an exact, case-insensitive country filter. Users can clear/change the country field, and newly created events inherit that country. These links do not create missing Claude records or connect a new data provider.
