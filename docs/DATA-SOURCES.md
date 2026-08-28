# Data-source policy

## Required disclosure fields

Each normalized record needs a stable filing/transaction ID, filer ID, ticker mapping confidence, direction, amount range, executed date when reported, public-availability timestamp, source URL, retrieval time, raw-payload hash, and parser version.

## Source order

1. Official House and Senate disclosure databases or permitted exports.
2. A vendor feed only under its documented license and automation terms.
3. Manual review for ticker mappings and amendments.

Capitol Trades is helpful for manual research and validation. This project does not automate retrieval from it because a public webpage alone is not a data license or durable production API contract.

## Ingestion safeguards

- Preserve immutable raw sources before parsing.
- Make loaders idempotent with filing IDs and content hashes.
- Record amendments rather than overwriting originals.
- Alert on missing fields and ticker-mapping ambiguity.
- Never infer exact dollars from disclosure ranges; use the lower bound.
