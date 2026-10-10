# Atlas v1.4 infrastructure ingestion

Atlas separates upstream data acquisition from mapping, validation and deduplication.

1. Confirm dataset access, redistribution rights, attribution and update terms before downloading or publishing any provider data.
2. Convert source CSV/JSON records to plain objects; specify a RowMapping for provider-specific column names.
3. Call mapInfrastructureRows(rows, mapping, { provider, datasetUrl, retrievedAt, license }).
4. Review skipped records, then call importInfrastructure(mapped.batch, existingAssets).
5. Review rejected records and duplicates before adding accepted records to a curated, versioned dataset.
6. Review operating status, asset identity and coordinates against asset-specific documentation before describing records as verified.

Important limitations:
- The mapping module does not download external data, automatically establish license compliance or independently verify coordinates.
- Imported coordinates are marked approximate, never site-verified.
- Missing coordinates stay null. Pipelines require sourced route geometry before line rendering.
- Matching is conservative (identifier or normalized kind/country/name). It can miss aliases or conflate genuinely different facilities with identical names. Human review remains necessary.
- Broad industrial regions or clusters should not be represented as single facilities.
- Source URLs are provenance references, not proof that an individual row has been independently confirmed.

Next: select a licensed downloadable dataset, implement a provider-specific adapter, add tests, then wire a reviewed import snapshot into the application.
