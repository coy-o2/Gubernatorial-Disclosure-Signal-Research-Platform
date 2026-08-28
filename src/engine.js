export const DEFAULT_CONFIG = Object.freeze({
  windowDays: 30,
  minDistinctFilers: 3,
  minDistinctStates: 2,
  minLowerBoundDollars: 100_000,
  holdingDays: 63,
  transactionCostBps: 25,
  shortGross: 0.25,
  targetNetBeta: 0.35,
  annualBorrowRate: 0.03,
  maxPositions: 10,
});

const DAY = 86_400_000;
const day = (value) => new Date(`${value}T00:00:00Z`);
const iso = (value) => value.toISOString().slice(0, 10);

function representativeTrades(records) {
  const byFiler = new Map();
  for (const record of records) {
    const current = byFiler.get(record.filerId);
    if (!current || record.amountLower > current.amountLower || (record.amountLower === current.amountLower && record.availableAt > current.availableAt)) {
      byFiler.set(record.filerId, record);
    }
  }
  return [...byFiler.values()];
}

export function buildClusters(disclosures, asOf, suppliedConfig = {}, direction = 'buy') {
  const config = { ...DEFAULT_CONFIG, ...suppliedConfig };
  const cutoff = day(asOf).getTime() - (config.windowDays - 1) * DAY;
  const candidates = disclosures.filter((record) => record.transaction === direction && day(record.availableAt).getTime() >= cutoff && record.availableAt <= asOf);
  const byTicker = candidates.reduce((groups, record) => {
    groups.set(record.ticker, [...(groups.get(record.ticker) ?? []), record]);
    return groups;
  }, new Map());

  return [...byTicker.entries()].map(([ticker, records]) => {
    const representatives = representativeTrades(records);
    const states = new Set(representatives.map((record) => record.state));
    const lowerBound = representatives.reduce((sum, record) => sum + record.amountLower, 0);
    const latestAvailable = representatives.map((record) => record.availableAt).sort().at(-1);
    const score = Math.min(40, representatives.length * 10) + Math.min(20, states.size * 10) + Math.min(25, Math.log10(Math.max(lowerBound, 1)) * 5 - 15) + Math.max(0, 15 - Math.floor((day(asOf) - day(latestAvailable)) / DAY) / 2);
    const eligible = representatives.length >= config.minDistinctFilers && states.size >= config.minDistinctStates && lowerBound >= config.minLowerBoundDollars;
    return { ticker, direction, records, representatives, filers: representatives.length, states: states.size, lowerBound, latestAvailable, score: Math.round(score), eligible };
  }).sort((a, b) => b.score - a.score || b.lowerBound - a.lowerBound);
}

function returnAt(bars, index) {
  return index > 0 && bars[index - 1]?.close ? bars[index].close / bars[index - 1].close - 1 : 0;
}

function rollingBeta(stockBars, marketBars, index, window = 20) {
  const start = Math.max(1, index - window + 1);
  const market = []; const stock = [];
  for (let cursor = start; cursor <= index; cursor += 1) {
    market.push(returnAt(marketBars, cursor)); stock.push(returnAt(stockBars, cursor));
  }
  const marketMean = market.reduce((sum, value) => sum + value, 0) / market.length;
  const stockMean = stock.reduce((sum, value) => sum + value, 0) / stock.length;
  const covariance = market.reduce((sum, value, cursor) => sum + (value - marketMean) * (stock[cursor] - stockMean), 0);
  const variance = market.reduce((sum, value) => sum + (value - marketMean) ** 2, 0);
  return variance ? Math.min(1.8, Math.max(0.5, covariance / variance)) : 1;
}

export function runHedgedBacktest(disclosures, priceSeries, suppliedConfig = {}) {
  const config = { ...DEFAULT_CONFIG, ...suppliedConfig };
  const marketBars = priceSeries.SPY;
  if (!marketBars) throw new Error('SPY price series is required for the hedged backtest.');
  let hedgedNav = 100_000; let spyNav = 100_000;
  const activeShorts = new Map(); const scheduled = new Map(); const triggered = new Set(); const curve = [];
  for (let index = 1; index < marketBars.length; index += 1) {
    const currentDate = marketBars[index].date;
    for (const [ticker, position] of activeShorts) if (index >= position.exitIndex) activeShorts.delete(ticker);
    for (const cluster of scheduled.get(currentDate) ?? []) {
      if (activeShorts.has(cluster.ticker) || !priceSeries[cluster.ticker]) continue;
      activeShorts.set(cluster.ticker, { weight: config.shortGross / config.maxPositions, beta: rollingBeta(priceSeries[cluster.ticker], marketBars, index), exitIndex: Math.min(marketBars.length - 1, index + config.holdingDays) });
      hedgedNav *= 1 - (config.shortGross / config.maxPositions) * config.transactionCostBps / 10_000;
    }
    const saleClusters = buildClusters(disclosures, currentDate, config, 'sell');
    const nextDate = marketBars[index + 1]?.date;
    for (const cluster of saleClusters.filter((item) => item.eligible && item.latestAvailable === currentDate)) {
      const key = `${cluster.ticker}:${cluster.latestAvailable}`;
      if (nextDate && !triggered.has(key)) { scheduled.set(nextDate, [...(scheduled.get(nextDate) ?? []), cluster]); triggered.add(key); }
    }
    const active = [...activeShorts.entries()];
    const shortGross = active.reduce((sum, [, position]) => sum + position.weight, 0);
    const shortBeta = active.reduce((sum, [, position]) => sum + position.weight * position.beta, 0);
    const spyWeight = Math.min(1, config.targetNetBeta + shortBeta);
    const marketReturn = returnAt(marketBars, index);
    const shortReturn = active.reduce((sum, [ticker, position]) => sum + position.weight * returnAt(priceSeries[ticker], index), 0);
    const borrowCost = shortGross * config.annualBorrowRate / 252;
    hedgedNav *= 1 + spyWeight * marketReturn - shortReturn - borrowCost;
    spyNav *= 1 + marketReturn;
    curve.push({ date: currentDate, nav: hedgedNav, spyNav, shortGross, spyWeight });
  }
  const maxDrawdown = curve.reduce((state, point) => ({ peak: Math.max(state.peak, point.nav), drawdown: Math.min(state.drawdown, point.nav / Math.max(state.peak, point.nav) - 1) }), { peak: 0, drawdown: 0 }).drawdown;
  return { curve, finalNav: hedgedNav, spyNav, maxDrawdown };
}

export function buildPortfolio(clusters, suppliedConfig = {}) {
  const config = { ...DEFAULT_CONFIG, ...suppliedConfig };
  const selected = clusters.filter((cluster) => cluster.eligible).slice(0, config.maxPositions);
  return selected.map((cluster) => ({ ...cluster, weight: selected.length ? 1 / selected.length : 0 }));
}

export function runPointInTimeBacktest(disclosures, priceSeries, suppliedConfig = {}) {
  const config = { ...DEFAULT_CONFIG, ...suppliedConfig };
  const dates = [...new Set(Object.values(priceSeries).flat().map((bar) => bar.date))].sort();
  const priceOn = new Map(Object.entries(priceSeries).map(([ticker, bars]) => [ticker, new Map(bars.map((bar) => [bar.date, bar.close]))]));
  const firstPrices = Object.fromEntries(Object.entries(priceSeries).map(([ticker, bars]) => [ticker, bars[0]?.close]));
  let cash = 100_000;
  const holdings = new Map();
  const scheduled = new Map();
  const triggered = new Set();
  const curve = [];
  const closedTrades = [];

  for (let index = 0; index < dates.length; index += 1) {
    const currentDate = dates[index];
    const price = (ticker) => priceOn.get(ticker)?.get(currentDate) ?? firstPrices[ticker];
    for (const [ticker, holding] of holdings) {
      if (index >= holding.exitIndex) {
        const proceeds = holding.shares * price(ticker) * (1 - config.transactionCostBps / 10_000);
        cash += proceeds;
        closedTrades.push({ ticker, entryDate: holding.entryDate, exitDate: currentDate, returnPct: proceeds / holding.costBasis - 1 });
        holdings.delete(ticker);
      }
    }
    for (const cluster of scheduled.get(currentDate) ?? []) {
      if (holdings.has(cluster.ticker) || !price(cluster.ticker)) continue;
      const slots = Math.max(1, config.maxPositions - holdings.size);
      const allocation = cash / slots;
      if (allocation < 500) continue;
      const entryPrice = price(cluster.ticker) * (1 + config.transactionCostBps / 10_000);
      holdings.set(cluster.ticker, { shares: allocation / entryPrice, costBasis: allocation, entryDate: currentDate, exitIndex: Math.min(dates.length - 1, index + config.holdingDays) });
      cash -= allocation;
    }
    const clusters = buildClusters(disclosures, currentDate, config);
    const nextDate = dates[index + 1];
    for (const cluster of clusters.filter((item) => item.eligible && item.latestAvailable === currentDate)) {
      const key = `${cluster.ticker}:${cluster.latestAvailable}`;
      if (nextDate && !triggered.has(key)) {
        scheduled.set(nextDate, [...(scheduled.get(nextDate) ?? []), cluster]);
        triggered.add(key);
      }
    }
    const nav = cash + [...holdings.entries()].reduce((sum, [ticker, holding]) => sum + holding.shares * price(ticker), 0);
    curve.push({ date: currentDate, nav, cash, holdings: holdings.size });
  }
  const peak = curve.reduce((state, point) => ({ peak: Math.max(state.peak, point.nav), drawdown: Math.min(state.drawdown, point.nav / Math.max(state.peak, point.nav) - 1) }), { peak: 0, drawdown: 0 });
  return { curve, closedTrades, maxDrawdown: peak.drawdown, finalNav: curve.at(-1)?.nav ?? 100_000 };
}

export const formatMoney = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
export const formatDate = (value) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(day(value));
export { iso };
