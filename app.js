import { DEFAULT_CONFIG, buildClusters, formatDate, formatMoney, runPointInTimeBacktest } from './src/engine.js';
import { AS_OF, DISCLOSURES, PRICE_SERIES } from './src/seed-data.js';

const inputs = { windowDays: document.querySelector('#window'), minDistinctFilers: document.querySelector('#filers'), minDistinctStates: document.querySelector('#states'), minLowerBoundDollars: document.querySelector('#dollars'), holdingDays: document.querySelector('#hold') };
const outputs = { windowDays: '#window-out', minDistinctFilers: '#filers-out', minDistinctStates: '#states-out', minLowerBoundDollars: '#dollars-out', holdingDays: '#hold-out' };
const pct = (value) => `${value >= 0 ? '+' : ''}${(value * 100).toFixed(2)}%`;

function configFromInputs() { return Object.fromEntries(Object.entries(inputs).map(([key, element]) => [key, Number(element.value)])); }
function drawChart(curve) {
  const values = curve.map((point) => point.nav); const min = Math.min(...values); const max = Math.max(...values); const range = Math.max(1, max - min);
  const points = values.map((value, index) => `${(index / (values.length - 1)) * 760},${238 - ((value - min) / range) * 210}`).join(' ');
  document.querySelector('#equity-chart').innerHTML = `<defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#20ad81" stop-opacity=".22"/><stop offset="1" stop-color="#20ad81" stop-opacity="0"/></linearGradient></defs><path class="gridline" d="M0 18H760M0 125H760M0 232H760"/><polyline points="${points} 760,250 0,250" fill="url(#fill)"/><polyline points="${points}" fill="none" stroke="#159269" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
  document.querySelector('#top-label').textContent = formatMoney(max); document.querySelector('#mid-label').textContent = formatMoney((max + min) / 2); document.querySelector('#bottom-label').textContent = formatMoney(min);
  document.querySelector('#first-date').textContent = formatDate(curve[0].date); document.querySelector('#last-date').textContent = formatDate(curve.at(-1).date);
}
function render() {
  const config = { ...DEFAULT_CONFIG, ...configFromInputs() };
  Object.entries(inputs).forEach(([key, input]) => { const value = Number(input.value); document.querySelector(outputs[key]).textContent = key === 'minLowerBoundDollars' ? formatMoney(value) : key === 'windowDays' ? `${value} days` : key === 'holdingDays' ? `${value} sessions` : value; });
  const clusters = buildClusters(DISCLOSURES, AS_OF, config); const eligible = clusters.filter((cluster) => cluster.eligible); const result = runPointInTimeBacktest(DISCLOSURES, PRICE_SERIES, config); const totalReturn = result.finalNav / 100_000 - 1; const last = result.curve.at(-1);
  document.querySelector('#nav').textContent = formatMoney(result.finalNav); document.querySelector('#total-return').textContent = `${pct(totalReturn)} simulated total return`; document.querySelector('#total-return').className = totalReturn >= 0 ? 'positive' : '';
  document.querySelector('#signal-count').textContent = eligible.length; document.querySelector('#signal-detail').textContent = `${clusters.length} tickers observed in window`; document.querySelector('#drawdown').textContent = pct(result.maxDrawdown); document.querySelector('#cash').textContent = pct(last.cash / last.nav);
  document.querySelector('#rule-text').textContent = `≥ ${config.minDistinctFilers} officials · ≥ ${config.minDistinctStates} states · ${formatMoney(config.minLowerBoundDollars)}`;
  document.querySelector('#signals-table').innerHTML = clusters.map((cluster) => `<tr><td>${cluster.ticker}</td><td>${cluster.filers}</td><td>${cluster.states}</td><td>${formatMoney(cluster.lowerBound)}</td><td>${formatDate(cluster.latestAvailable)}</td><td class="good">${cluster.score}</td><td><span class="badge ${cluster.eligible ? '' : 'watch'}">${cluster.eligible ? 'ELIGIBLE' : 'WATCH'}</span></td></tr>`).join('');
  drawChart(result.curve);
}
document.querySelector('#as-of').textContent = formatDate(AS_OF); Object.values(inputs).forEach((input) => input.addEventListener('input', render)); document.querySelector('#run').addEventListener('click', render); render();
