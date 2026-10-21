# Brazil Election & EWZ Tracker

Available at `/research/brazil`, with links from Atlas home, navigation, Research and Brazil's country workspace.

The interactive tracker is shipped in `public/trackers/brazil/`. A same-origin frame isolates its CSS from Tailwind and automatically follows content height. No third-party embed, new dependencies, credentials, or server data feed are required.

Research snapshot: 21 October 2026. Initial holdings: official iShares CSV dated 20 October 2026. The 24 company rows represent 25 selected share-class positions because Petrobras is combined. Other share classes are not combined. These are not the whole fund.

The tracker labels documented relationships, campaign proposals, historical misconduct and analytical scenarios separately. Unverified company links are identified. Imported CSVs are checked for expected headers, date, fund identity and core positions but their provenance is not authenticated. Imported weights, watchlist selections and notes are stored only on that browser. No automatic refresh or price feed is represented.

For updates, edit `app.js` and `companies.json` with source links and dates. CSV import updates only weights and the holdings date, not political research. Do not substitute imported data for independently checked research. The standalone published preview is not a runtime dependency.
