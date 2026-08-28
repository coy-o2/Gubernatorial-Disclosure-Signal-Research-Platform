import test from 'node:test';
import assert from 'node:assert/strict';
import { buildClusters, buildPortfolio } from './engine.js';

const rows = [
  { filerId: 'one', ticker: 'ABC', state: 'CA', availableAt: '2026-08-01', amountLower: 50_000, transaction: 'buy' },
  { filerId: 'two', ticker: 'ABC', state: 'TX', availableAt: '2026-08-02', amountLower: 50_000, transaction: 'buy' },
  { filerId: 'three', ticker: 'ABC', state: 'NY', availableAt: '2026-08-03', amountLower: 50_000, transaction: 'buy' },
  { filerId: 'one', ticker: 'ABC', state: 'CA', availableAt: '2026-08-04', amountLower: 5_000, transaction: 'buy' },
];

test('clusters deduplicate one official and apply all thresholds', () => {
  const [cluster] = buildClusters(rows, '2026-08-05');
  assert.equal(cluster.filers, 3);
  assert.equal(cluster.lowerBound, 150_000);
  assert.equal(cluster.eligible, true);
});

test('portfolio gives each selected signal an equal weight', () => {
  const portfolio = buildPortfolio(buildClusters(rows, '2026-08-05'));
  assert.equal(portfolio.length, 1);
  assert.equal(portfolio[0].weight, 1);
});
