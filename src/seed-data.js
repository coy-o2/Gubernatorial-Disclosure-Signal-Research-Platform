// Fictional records. Their sole purpose is exercising the point-in-time engine and UI.
export const AS_OF = '2026-08-27';
export const DISCLOSURES = [
  ['a1','AXON','CA','2026-05-11',25000],['a2','AXON','TX','2026-05-15',50000],['a3','AXON','VA','2026-05-19',50000],
  ['b1','NOVA','NY','2026-06-08',15000],['b2','NOVA','CO','2026-06-13',25000],['b3','NOVA','IL','2026-06-17',75000],
  ['c1','CEDAR','FL','2026-06-29',50000],['c2','CEDAR','WA','2026-07-03',50000],['c3','CEDAR','MI','2026-07-07',25000],
  ['d1','TERRA','OH','2026-07-20',25000],['d2','TERRA','AZ','2026-07-25',25000],['d3','TERRA','PA','2026-07-28',50000],
  ['e1','NOVA','NY','2026-08-03',100000],['e2','NOVA','CO','2026-08-08',50000],['e3','NOVA','IL','2026-08-13',50000],
  ['f1','BIRCH','OR','2026-08-08',25000],['f2','BIRCH','MA','2026-08-14',25000],
  ['s1','TERRA','OH','2026-08-01',50000,'sell'],['s2','TERRA','AZ','2026-08-07',50000,'sell'],['s3','TERRA','PA','2026-08-12',50000,'sell'],
].map(([filerId, ticker, state, availableAt, amountLower, transaction = 'buy'], index) => ({
  id: `seed-${index + 1}`, filerId, ticker, state, availableAt, amountLower, amountUpper: amountLower * 3,
  transaction, executedAt: availableAt, sourceUrl: 'seed://fictional', retrievedAt: AS_OF,
}));

const seeds = { SPY: 520, AXON: 108, NOVA: 72, CEDAR: 46, TERRA: 88, BIRCH: 62 };
const dailyDrift = { SPY: .0005, AXON: .003, NOVA: .0007, CEDAR: .0014, TERRA: .0002, BIRCH: -.0005 };
export const PRICE_SERIES = Object.fromEntries(Object.entries(seeds).map(([ticker, start]) => {
  let price = start;
  let sequence = ticker.charCodeAt(0);
  const bars = [];
  for (let time = Date.parse('2026-04-01T00:00:00Z'); time <= Date.parse(AS_OF + 'T00:00:00Z'); time += 86_400_000) {
    const date = new Date(time);
    if (date.getUTCDay() === 0 || date.getUTCDay() === 6) continue;
    sequence = (sequence * 1664525 + 1013904223) >>> 0;
    price *= 1 + dailyDrift[ticker] + ((sequence / 2 ** 32) - .5) * .018;
    bars.push({ date: date.toISOString().slice(0, 10), close: Number(price.toFixed(2)) });
  }
  return [ticker, bars];
}));
