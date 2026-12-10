import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  toMonthly, cashFlowRemainder, starterBuffer, emergencyReserve, describeMonths,
  additionalCapacity, debtStrategies, selectFocus
} from '../public/js/finance.js';
import { parseMoney, parseRate } from '../public/js/format.js';

function profile(overrides = {}) {
  return {
    income: [],
    expenses: [],
    bills: [],
    debts: [],
    needs: [],
    savings: {
      general: { amount: 0, certainty: 'exact' },
      emergency: { amount: 0, certainty: 'exact' },
      committed: { amount: 0 }
    },
    preferences: { repayment: 'compare' },
    ...overrides
  };
}

const monthlyIncome = (dollars, extra = {}) => ({ amount: dollars * 100, frequency: 'monthly', certainty: 'exact', variability: 'same', lowerAmount: null, basis: 'after', ...extra });
const monthlyExpense = (dollars, extra = {}) => ({ type: 'housing', amount: dollars * 100, frequency: 'monthly', certainty: 'exact', varies: 'no', higherAmount: null, ...extra });
const debt = (label, balance, apr, minimum, extra = {}) => ({
  label, type: 'credit-card', balance: balance === null ? null : balance * 100,
  apr: apr === null ? null : Math.round(apr * 100), aprKnown: apr === null ? 'unknown' : 'known',
  minimum: minimum === null ? null : minimum * 100, frequency: 'monthly', status: 'current', seriousWarning: 'no', ...extra
});

test('biweekly income uses 26 pay periods a year', () => {
  assert.equal(toMonthly(125000, 'biweekly'), 270833);
  assert.equal(toMonthly(125000, 'twice-monthly'), 250000);
  assert.equal(toMonthly(100000, 'irregular'), null);
});

test('scenario S01: remainder, reserve, coverage and strategy order', () => {
  const p = profile({
    income: [monthlyIncome(3200)],
    expenses: [monthlyExpense(2000)],
    debts: [debt('Card A', 2000, 24, 75), debt('Card B', 4000, 18, 125), debt('Loan', 6000, 10, 300)],
    savings: { general: { amount: 0, certainty: 'exact' }, emergency: { amount: 80000, certainty: 'exact' }, committed: { amount: 0 } }
  });
  assert.equal(cashFlowRemainder(p).amount, 70000);
  const reserve = emergencyReserve(p);
  assert.equal(reserve.basis, 250000);
  assert.equal(reserve.low, 750000);
  assert.equal(reserve.high, 1500000);
  assert.equal(describeMonths(reserve.coverageMonths), 'Less than one month');
  assert.equal(starterBuffer(p).status, 'met');
  const strategies = debtStrategies(p);
  for (const name of ['avalanche', 'snowball', 'hybrid']) {
    assert.deepEqual(strategies[name].order.map((d) => d.label), ['Card A', 'Card B', 'Loan']);
  }
  assert.deepEqual(strategies.hybrid.totals, [2, 4, 6]);
});

test('scenario S03: a near-term need is spread over its horizon, not subtracted from one month', () => {
  const p = profile({
    income: [monthlyIncome(2300)],
    expenses: [monthlyExpense(2000)],
    needs: [{ label: 'Car repair', amount: 70000, setAside: 0, withinMonths: 2 }]
  });
  const capacity = additionalCapacity(p);
  assert.equal(capacity.amount, 0);
});

test('scenario S04: an unknown required payment makes the remainder an upper bound', () => {
  const p = profile({ income: [monthlyIncome(2500)], expenses: [monthlyExpense(2050)], debts: [debt('Loan', 3000, 12, null)] });
  const remainder = cashFlowRemainder(p);
  assert.equal(remainder.amount, 45000);
  assert.equal(remainder.kind, 'upper-bound');
  assert.equal(additionalCapacity(p).amount, null);
});

test('scenario S05: committed emergency savings are not counted twice', () => {
  const p = profile({
    income: [monthlyIncome(2400)], expenses: [monthlyExpense(2000)],
    savings: { general: { amount: 0, certainty: 'exact' }, emergency: { amount: 120000, certainty: 'exact' }, committed: { amount: 70000 } }
  });
  const starter = starterBuffer(p);
  assert.equal(starter.uncommitted, 50000);
  assert.equal(starter.status, 'met');
});

test('scenario S06: unknown APR makes avalanche and hybrid partial but snowball complete', () => {
  const p = profile({
    income: [monthlyIncome(3000)], expenses: [monthlyExpense(2000)],
    debts: [debt('Card A', 1500, 27.99, 60), debt('Card B', 3200, 19.99, 95), debt('Loan', 4500, null, 180)]
  });
  const strategies = debtStrategies(p);
  assert.deepEqual(strategies.snowball.order.map((d) => d.label), ['Card A', 'Card B', 'Loan']);
  assert.equal(strategies.snowball.status, 'complete');
  assert.equal(strategies.avalanche.status, 'partial');
  assert.deepEqual(strategies.hybrid.order.map((d) => d.label), ['Card A', 'Card B']);
  assert.deepEqual(strategies.hybrid.totals, [2, 4]);
  assert.equal(cashFlowRemainder(p).payments, 33500);
});

test('scenario S07: fee-based payday loans are excluded from mathematical ordering', () => {
  const p = profile({
    income: [monthlyIncome(3000)], expenses: [monthlyExpense(2000)],
    debts: [debt('Payday', 460, null, 460, { type: 'payday' }), debt('Card', 1800, 24.99, 65), debt('Loan', 3500, 12, 140)]
  });
  const strategies = debtStrategies(p);
  assert.deepEqual(strategies.avalanche.order.map((d) => d.label), ['Card', 'Loan']);
  assert.equal(strategies.excluded.length, 1);
});

test('scenario S08: a negative remainder leads to Building Stability with no capacity', () => {
  const p = profile({ income: [monthlyIncome(2700)], expenses: [monthlyExpense(2750)], debts: [debt('Card', 2000, 22, 400)] });
  assert.equal(cashFlowRemainder(p).amount, -45000);
  assert.equal(additionalCapacity(p).amount, 0);
  assert.equal(selectFocus(p, null).focus, 'building-stability');
});

test('hybrid ties break by higher APR, then smaller balance', () => {
  const p = profile({ debts: [debt('B', 1000, 10, 50), debt('A', 3000, 20, 50), debt('C', 2000, 15, 50)] });
  const hybrid = debtStrategies(p).hybrid;
  assert.deepEqual(hybrid.order.map((d) => d.label), ['A', 'C', 'B']);
  assert.deepEqual(hybrid.totals, [4, 4, 4]);
});

test('a serious notice triggers Protecting Essentials before other findings', () => {
  const p = profile({
    income: [monthlyIncome(4000)], expenses: [monthlyExpense(2000)],
    bills: [{ type: 'electric', label: 'Electric bill', status: 'past-due', consequence: 'notice', timing: 'now' }]
  });
  assert.equal(selectFocus(p, null).focus, 'protecting-essentials');
});

test('money and rates are parsed into whole units without floating point drift', () => {
  assert.equal(parseMoney('$1,250.5'), 125050);
  assert.equal(parseMoney(''), null);
  assert.equal(parseRate('24.99'), 2499);
  assert.throws(() => parseMoney('12abc'), RangeError);
});
