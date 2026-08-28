# Capitol Signal Research Lab

A browser-based, point-in-time research prototype for studying **public congressional transaction disclosures**. It is deliberately long-only, hypothetical, and disconnected from any brokerage. The included data is fictional.

## What works now

- Configurable buy and sale disclosure clusters, plus a beta-adjusted long-SPY / short-sale-cluster simulator.
- Next-session execution with modeled transaction costs.
- Unit tests for official-level deduplication and eligibility.
- Audit-oriented disclosure schema, source policy, and methodology.

## Run it

```bash
npm test
npm run serve
```

Open `http://localhost:8080`. No third-party JavaScript dependencies are required.

## Production boundary

Do not replace the seed data with untracked page scraping. A production adapter must use a source you are allowed to automate and retain its raw-source metadata. Capitol Trades may be useful for manual validation; it is not used as an automated source here.

## GitHub workflow

This work is on `codex/congressional-disclosure-research`. After adding a GitHub remote:

```bash
git remote add origin <your-repository-url>
git push -u origin codex/congressional-disclosure-research
```
