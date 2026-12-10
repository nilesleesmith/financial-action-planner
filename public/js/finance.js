// Financial rules for the Financial Action Planner.
// Amounts are integer cents. APRs are basis points (24.99% = 2499). null means unknown, never zero.
// All functions are deterministic: the same profile always produces the same assessment.

export const STARTER_BUFFER_CENTS = 50000;
const ESTIMATE_TOLERANCE = 0.1;

const monthlyFactors = {
  weekly: 52 / 12,
  biweekly: 26 / 12,
  'twice-monthly': 2,
  monthly: 1,
  quarterly: 1 / 3,
  yearly: 1 / 12
};

// Converts an amount at a stated frequency into a monthly equivalent using annualized factors.
export function toMonthly(amount, frequency) {
  if (amount === null || amount === undefined) return null;
  const factor = monthlyFactors[frequency];
  if (factor === undefined) return null;
  return Math.round(amount * factor);
}

// Adds monthly amounts while tracking unknowns and estimates.
function total(entries) {
  let sum = 0;
  let unknown = 0;
  let estimatedAmount = 0;
  for (const entry of entries) {
    if (entry.monthly === null) {
      unknown += 1;
    } else {
      sum += entry.monthly;
      if (entry.certainty !== 'exact') estimatedAmount += entry.monthly;
    }
  }
  return { sum, unknown, estimatedAmount };
}

function incomeEntries(profile, scenario) {
  return profile.income.map((income) => {
    const useLower = scenario === 'lower' && income.variability === 'lot' && income.lowerAmount !== null;
    const amount = useLower ? income.lowerAmount : income.amount;
    return { monthly: toMonthly(amount, income.frequency), certainty: income.certainty };
  });
}

function expenseEntries(profile, scenario) {
  return profile.expenses.map((expense) => {
    const useHigher = scenario === 'higher' && expense.varies !== 'no' && expense.higherAmount !== null;
    const amount = useHigher ? expense.higherAmount : expense.amount;
    return { monthly: toMonthly(amount, expense.frequency), certainty: expense.certainty };
  });
}

// Debts whose payments are currently required, whether up to date or behind.
export function requiredDebts(profile) {
  return profile.debts.filter((debt) => debt.status !== 'not-required');
}

function paymentEntries(profile) {
  return requiredDebts(profile).map((debt) => ({
    monthly: toMonthly(debt.minimum, debt.frequency),
    certainty: debt.minimumCertainty || 'exact'
  }));
}

// Reported cash-flow remainder: income minus recurring essentials minus required payments.
// Overdue and one-time amounts are excluded. An unknown required payment makes the result an upper bound.
export function cashFlowRemainder(profile, scenario = 'typical') {
  const income = total(incomeEntries(profile, scenario === 'stressed' ? 'lower' : 'typical'));
  const essentials = total(expenseEntries(profile, scenario === 'stressed' ? 'higher' : 'typical'));
  const payments = total(paymentEntries(profile));

  if (profile.income.length === 0 || income.unknown > 0 || essentials.unknown > 0) {
    return { amount: null, kind: 'unknown', income: null, essentials: null, payments: payments.sum };
  }
  const amount = income.sum - essentials.sum - payments.sum;
  const estimated = income.estimatedAmount + essentials.estimatedAmount + payments.estimatedAmount;
  const tolerance = Math.round(estimated * ESTIMATE_TOLERANCE);
  let kind = estimated > 0 ? 'estimated' : 'exact';
  if (payments.unknown > 0) kind = 'upper-bound';
  const roughlyBalanced = kind !== 'upper-bound' && estimated > 0 && Math.abs(amount) <= tolerance;
  return {
    amount,
    kind,
    roughlyBalanced,
    income: income.sum,
    essentials: essentials.sum,
    payments: payments.sum,
    unknownPayments: payments.unknown,
    beforeTaxIncome: profile.income.some((income) => income.basis === 'before')
  };
}

// A stressed case is reported only when a realistic lower income or higher cost exists.
export function hasStressedScenario(profile) {
  const lowerIncome = profile.income.some((income) => income.variability === 'lot' && income.lowerAmount !== null);
  const higherCost = profile.expenses.some((expense) => expense.varies !== 'no' && expense.higherAmount !== null);
  return lowerIncome || higherCost;
}

export function savingsPosition(profile) {
  const emergency = profile.savings.emergency.amount;
  const committed = profile.savings.committed.amount ?? 0;
  const uncommitted = emergency === null ? null : Math.max(0, emergency - committed);
  return { emergency, committed, uncommitted, general: profile.savings.general.amount };
}

// Remaining unfunded amount of each foreseeable essential need.
export function nearTermNeeds(profile) {
  return profile.needs.map((need) => ({
    ...need,
    unfunded: need.amount === null ? null : Math.max(0, need.amount - (need.setAside ?? 0))
  }));
}

// The starter reference is $500 or the larger unfunded amount of a foreseeable essential need.
// It is a reference, not a gate that blocks urgent essential action.
export function starterBuffer(profile) {
  const needs = nearTermNeeds(profile);
  const largestNeed = needs.reduce((largest, need) => Math.max(largest, need.unfunded ?? 0), 0);
  const reference = Math.max(STARTER_BUFFER_CENTS, largestNeed);
  const { uncommitted } = savingsPosition(profile);
  let status = 'cannot-determine';
  if (uncommitted !== null) status = uncommitted >= reference ? 'met' : 'not-met';
  return { reference, adjusted: reference > STARTER_BUFFER_CENTS, uncommitted, status };
}

// Full emergency reserve reference: three to six months of essentials and continuing required payments.
export function emergencyReserve(profile) {
  const remainder = cashFlowRemainder(profile);
  if (remainder.essentials === null || remainder.unknownPayments > 0) {
    return { basis: null, low: null, high: null, coverageMonths: null };
  }
  const basis = remainder.essentials + remainder.payments;
  const { uncommitted } = savingsPosition(profile);
  const coverageMonths = uncommitted === null || basis === 0 ? null : uncommitted / basis;
  return { basis, low: basis * 3, high: basis * 6, coverageMonths };
}

export function describeMonths(months) {
  if (months === null) return 'Cannot yet determine';
  if (months < 1) return 'Less than one month';
  const halves = Math.round(months * 2) / 2;
  const whole = Math.floor(halves);
  const label = halves % 1 === 0 ? String(whole) : `${whole}½`;
  return `About ${label} ${halves === 1 ? 'month' : 'months'}`;
}

// Potential additional-action capacity. A positive remainder is not automatically available:
// a reliable amount requires known payments, a non-negative stressed case, and funded near-term needs.
export function additionalCapacity(profile) {
  const typical = cashFlowRemainder(profile, 'typical');
  const reasons = [];
  if (typical.amount === null) reasons.push('Some income or essential expense amounts are not known yet.');
  if (typical.kind === 'upper-bound') reasons.push('At least one required payment amount is not known yet.');
  if (typical.beforeTaxIncome) reasons.push('Some income is entered before taxes, so the amount you receive is not known.');

  let monthly = typical.amount;
  if (hasStressedScenario(profile) && typical.amount !== null) {
    const stressed = cashFlowRemainder(profile, 'stressed');
    if (stressed.amount !== null && stressed.amount < 0) {
      reasons.push('In a lower-income or higher-cost month, money would run short.');
    }
    if (stressed.amount !== null) monthly = Math.min(monthly, stressed.amount);
  }

  for (const need of nearTermNeeds(profile)) {
    if (need.unfunded === null) {
      reasons.push(`The cost of "${need.label}" is not known yet.`);
    } else if (need.unfunded > 0 && monthly !== null) {
      const months = Math.max(1, need.withinMonths || 1);
      monthly -= Math.ceil(need.unfunded / months);
    }
  }

  if (reasons.length > 0) return { amount: null, reasons };
  if (monthly <= 0 || typical.roughlyBalanced) {
    return { amount: 0, reasons: ['After essentials, required payments, and upcoming needs, no money is reliably left over.'] };
  }
  return { amount: monthly, kind: typical.kind, reasons: [] };
}

const consequenceTiming = { now: 0, soon: 1, later: 2, unsure: 1 };

// Protective triage: serious consequences come from the situation, not from a category label.
export function urgentConcerns(profile, quick) {
  const concerns = [];
  for (const bill of profile.bills) {
    const behind = bill.status === 'past-due' || bill.status === 'partly-past-due';
    const serious = ['notice', 'happened'].includes(bill.consequence);
    if (serious || (behind && bill.consequence === 'possible')) {
      concerns.push({
        source: 'bill',
        title: bill.label || bill.type,
        detail: bill.consequence === 'happened'
          ? 'A serious consequence has already happened.'
          : 'You may face a serious consequence if this is not addressed.',
        timing: bill.timing || 'unsure'
      });
    }
  }
  for (const debt of profile.debts) {
    if (debt.status === 'behind' && debt.seriousWarning === 'yes') {
      concerns.push({
        source: 'debt',
        title: debt.label || debt.type,
        detail: 'You are behind and the lender has warned about a serious consequence.',
        timing: 'soon'
      });
    }
  }
  if (quick) concerns.push(...quickAssessmentConcerns(quick));
  return concerns.sort((a, b) => consequenceTiming[a.timing] - consequenceTiming[b.timing]);
}

const quickConcernRules = [
  ['q1f_housing', ['yes'], 'Housing may be at risk', 'soon'],
  ['q1f_utilities', ['disconnected'], 'An essential utility is disconnected', 'now'],
  ['q1f_utilities', ['notice'], 'An essential utility may be shut off', 'soon'],
  ['q1f_food', ['yes'], 'Getting enough food is difficult right now', 'now'],
  ['q1f_medical', ['yes'], 'Necessary medical care or medication is being delayed', 'soon'],
  ['q1f_transport_alternative', ['no'], 'Losing transportation could affect your income', 'soon'],
  ['q3f_warning', ['yes'], 'A lender has warned about a serious consequence', 'soon']
];

const q4Labels = {
  eviction: 'Risk of eviction or foreclosure',
  utility: 'Essential utility shutoff or disconnection',
  property: 'Risk of losing important secured property',
  legal: 'Legal action or a legally required payment',
  coverage: 'Loss of insurance or another needed service',
  warning: 'A serious warning or notice from a creditor or lender',
  other: 'Another serious consequence'
};

export function quickAssessmentConcerns(quick) {
  const answers = quick.answers || {};
  const concerns = [];
  for (const [key, values, title, timing] of quickConcernRules) {
    if (values.includes(answers[key])) concerns.push({ source: 'assessment', title, detail: 'From your Quick Assessment. If this has changed, update your answers.', timing });
  }
  for (const value of answers.q4 || []) {
    if (q4Labels[value]) {
      concerns.push({ source: 'assessment', title: q4Labels[value], detail: 'From your Quick Assessment. If this has changed, update your answers.', timing: 'soon' });
    }
  }
  return concerns;
}

export function sustainability(profile) {
  const remainder = cashFlowRemainder(profile);
  if (remainder.amount === null) return 'cannot-determine';
  if (remainder.kind === 'upper-bound') return remainder.amount < 0 ? 'not-sustainable' : 'cannot-determine';
  if (remainder.roughlyBalanced) return 'cannot-determine';
  return remainder.amount >= 0 ? 'sustainable' : 'not-sustainable';
}

export function resilience(profile) {
  const buffer = starterBuffer(profile);
  if (hasStressedScenario(profile)) {
    const stressed = cashFlowRemainder(profile, 'stressed');
    if (stressed.amount !== null && stressed.amount < 0 && buffer.status !== 'met') return 'constrained';
  }
  if (buffer.status === 'cannot-determine') return 'cannot-determine';
  return buffer.status === 'met' ? 'resilient' : 'constrained';
}

export function flexibility(profile) {
  const capacity = additionalCapacity(profile);
  if (capacity.amount === null) return 'cannot-determine';
  return capacity.amount > 0 ? 'sufficient' : 'constrained';
}

// Integrated Focus-Selection: triage, then sustainability, resilience, flexibility, then debt reduction.
export function selectFocus(profile, quick) {
  const concerns = urgentConcerns(profile, quick);
  const findings = {
    sustainability: sustainability(profile),
    resilience: resilience(profile),
    flexibility: flexibility(profile)
  };
  if (concerns.length > 0) return { focus: 'protecting-essentials', findings, concerns, confirmFirst: null };
  if (findings.sustainability === 'not-sustainable') return { focus: 'building-stability', findings, concerns, confirmFirst: null };
  if (findings.sustainability === 'cannot-determine') return { focus: null, findings, concerns, confirmFirst: 'sustainability' };
  if (findings.resilience === 'constrained') return { focus: 'creating-breathing-room', findings, concerns, confirmFirst: null };
  if (findings.flexibility === 'constrained') return { focus: 'creating-breathing-room', findings, concerns, confirmFirst: null };
  if (findings.resilience === 'cannot-determine') return { focus: null, findings, concerns, confirmFirst: 'resilience' };
  if (findings.flexibility === 'cannot-determine') return { focus: null, findings, concerns, confirmFirst: 'flexibility' };
  const hasDebt = requiredDebts(profile).some((debt) => debt.balance === null || debt.balance > 0);
  return { focus: hasDebt ? 'reducing-debt' : null, findings, concerns, confirmFirst: null };
}

// Debts that can be ordered mathematically. Fee-based short-term loans stay visible but are not ranked.
function strategyCandidates(profile) {
  return profile.debts.filter((debt) => debt.type !== 'payday' && (debt.balance === null || debt.balance > 0));
}

function competitionRanks(values, compare) {
  const sorted = [...values].sort(compare);
  return values.map((value) => 1 + sorted.findIndex((other) => compare(other, value) === 0));
}

const byAprDesc = (a, b) => b.apr - a.apr;
const byBalanceAsc = (a, b) => a.balance - b.balance;

export function debtStrategies(profile) {
  const candidates = strategyCandidates(profile);
  const excluded = profile.debts
    .filter((debt) => debt.type === 'payday')
    .map((debt) => ({ debt, reason: 'Short-term fee-based loans are handled by urgency, not by interest or balance order.' }));

  const withApr = candidates.filter((debt) => debt.aprKnown === 'known' && debt.apr !== null && debt.balance !== null);
  const withBalance = candidates.filter((debt) => debt.balance !== null);

  const avalanche = {
    order: [...withApr].sort((a, b) => byAprDesc(a, b) || byBalanceAsc(a, b)),
    unplaced: candidates.filter((debt) => !withApr.includes(debt)).map((debt) => ({ debt, reason: missingReason(debt) }))
  };
  const snowball = {
    order: [...withBalance].sort((a, b) => byBalanceAsc(a, b) || byAprDesc(a, b)),
    unplaced: candidates.filter((debt) => !withBalance.includes(debt)).map((debt) => ({ debt, reason: 'The balance is not known yet.' }))
  };

  const aprRanks = competitionRanks(withApr, byAprDesc);
  const balanceRanks = competitionRanks(withApr, byBalanceAsc);
  const ranked = withApr.map((debt, index) => ({ debt, total: aprRanks[index] + balanceRanks[index] }));
  ranked.sort((a, b) => a.total - b.total || byAprDesc(a.debt, b.debt) || byBalanceAsc(a.debt, b.debt));
  const hybrid = { order: ranked.map((entry) => entry.debt), totals: ranked.map((entry) => entry.total), unplaced: avalanche.unplaced };

  for (const strategy of [avalanche, snowball, hybrid]) {
    strategy.status = strategy.unplaced.length === 0 ? 'complete' : strategy.order.length > 0 ? 'partial' : 'unavailable';
  }
  return { avalanche, snowball, hybrid, excluded };
}

function missingReason(debt) {
  if (debt.balance === null) return 'The balance is not known yet.';
  if (debt.aprKnown === 'none') return 'This debt does not charge interest, so it is not ordered by interest rate.';
  return 'The interest rate (APR) is not known yet.';
}

export const strategyNames = {
  avalanche: 'Highest-interest-first / Debt avalanche',
  snowball: 'Smallest-balance-first / Debt snowball',
  hybrid: 'Hybrid APR + balance strategy',
  urgency: 'Urgency-first / Consequence-first'
};

export function preferredStrategy(profile) {
  const preference = profile.preferences.repayment;
  if (preference === 'smaller') return 'snowball';
  if (preference === 'balance') return 'hybrid';
  return 'avalanche';
}

// Facts that would change or sharpen the assessment, ordered by what they unlock.
export function informationToConfirm(profile) {
  const items = [];
  profile.income.forEach((income) => {
    if (income.amount === null || toMonthly(income.amount, income.frequency) === null) {
      items.push(`The amount and schedule of your ${income.label || 'income'}`);
    }
  });
  profile.expenses.forEach((expense) => {
    if (expense.amount === null || toMonthly(expense.amount, expense.frequency) === null) {
      items.push(`The amount and schedule of ${expense.label || expense.type}`);
    }
  });
  requiredDebts(profile).forEach((debt) => {
    if (debt.minimum === null) items.push(`The required payment for ${debt.label || debt.type}`);
  });
  profile.bills.forEach((bill) => {
    if (bill.timing === 'unsure' && bill.consequence !== 'none') items.push(`When action is needed on ${bill.label || bill.type}`);
  });
  profile.debts.forEach((debt) => {
    if (debt.balance === null) items.push(`The current balance of ${debt.label || debt.type}`);
    if (debt.aprKnown === 'unknown' && debt.type !== 'payday') items.push(`The interest rate (APR) of ${debt.label || debt.type}`);
  });
  if (profile.savings.emergency.amount === null) items.push('How much you have in emergency savings');
  profile.needs.forEach((need) => {
    if (need.amount === null) items.push(`The expected cost of ${need.label}`);
  });
  return items;
}

export function assess(profile, quick) {
  const selection = selectFocus(profile, quick);
  return {
    ...selection,
    remainder: cashFlowRemainder(profile),
    stressed: hasStressedScenario(profile) ? cashFlowRemainder(profile, 'stressed') : null,
    capacity: additionalCapacity(profile),
    savings: savingsPosition(profile),
    starter: starterBuffer(profile),
    reserve: emergencyReserve(profile),
    strategies: debtStrategies(profile),
    preferred: preferredStrategy(profile),
    toConfirm: informationToConfirm(profile)
  };
}
