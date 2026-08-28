# Methodology

## Research question

Do public disclosures that form a cross-official buying cluster have different subsequent returns than a transparent benchmark after accounting for disclosure lag and trading costs? This is not a claim that a disclosure reflects non-public information.

## Signal

For each ticker and evaluation date, keep purchases whose **public availability date** falls in the lookback window. Collapse multiple records belonging to one official (including spouse/dependent records) to their single largest reported lower-bound transaction. A ticker is eligible only if it passes each configured threshold.

The score rewards unique officials, state diversity, lower-bound value, and recency. It ranks candidates; it is not a prediction probability.

## Point-in-time simulation

The engine scans market sessions chronologically. An eligible cluster enters on the following session, pays 25 basis points on entry and exit, and holds for the configured number of sessions. A production backtest must also include delistings, splits, dividends, realistic price data, and a benchmark.

## Long-SPY / short-sale-cluster overlay

The hedged variant keeps a long SPY sleeve and opens short positions only for eligible **sale** clusters. It estimates each active short's rolling beta to SPY, then sets the SPY weight to `targetNetBeta + shortBasketBeta`. The initial model uses 25% short gross exposure, a +0.35 net-beta target, 3% annualized borrow, and a five-name maximum short basket. These are conservative research assumptions, not executable trading instructions.

## Validation plan

1. Lock a baseline before examining results.
2. Hold out the newest period for final testing.
3. Test nearby thresholds and report every variant.
4. Compare to SPY and a liquidity-matched equal-weight benchmark.
5. Report CAGR, volatility, drawdown, turnover, hit rate, and concentration.

Three years is enough for a learning prototype, not enough to establish a durable edge.
