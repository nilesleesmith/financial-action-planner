import { el, clear, showMessage, requireVault, api, newId } from './page.js';
import { loadProfile, loadQuick, loadPlan, savePlan, activePlan } from './records.js';
import { assess, describeMonths, strategyNames } from './finance.js';
import { buildRecommendation, focusNames, focusDescriptions, planSignature } from './recommendations.js';
import { formatMoney, formatRate } from './format.js';
import { preferenceFields, optionLabel } from './profile-fields.js';
import { goalLabel } from './questions.js';

const message = document.getElementById('plan-message');
let assessment;
let recommendation;
let profile;
let plan;

const findingText = {
  sustainability: {
    sustainable: 'Your regular income covers your essential expenses and required payments.',
    'not-sustainable': 'Your regular income does not currently cover your essential expenses and required payments.',
    'cannot-determine': 'We cannot yet tell whether your income covers your essential expenses and required payments.'
  },
  resilience: {
    resilient: 'You have a starter cushion for unexpected essential expenses.',
    constrained: 'You have little or no cushion for unexpected expenses or a lower-income month.',
    'cannot-determine': 'We cannot yet tell whether you have a cushion for unexpected expenses.'
  },
  flexibility: {
    sufficient: 'Some money is reliably left over each month after essentials, required payments, and upcoming needs.',
    constrained: 'No money is reliably left over each month after essentials, required payments, and upcoming needs.',
    'cannot-determine': 'We cannot yet tell how much money is reliably left over each month.'
  }
};

function remainderText(remainder) {
  if (remainder.amount === null) return 'Cannot yet determine';
  if (remainder.roughlyBalanced) return `Roughly balanced (about ${formatMoney(remainder.amount)})`;
  const prefix = remainder.kind === 'upper-bound' ? 'At most ' : remainder.kind === 'estimated' ? 'About ' : '';
  const amount = remainder.amount < 0 ? `${formatMoney(-remainder.amount)} short` : formatMoney(remainder.amount);
  return `${prefix}${amount} per month`;
}

function renderNumbers() {
  const { remainder, stressed, capacity, starter, reserve } = assessment;
  const starterStatus = { met: 'In place', 'not-met': 'Not yet in place', 'cannot-determine': 'Cannot yet determine' }[starter.status];
  const rows = [
    ['Monthly income', remainder.income === null ? 'Cannot yet determine' : formatMoney(remainder.income)],
    ['Essential expenses per month', remainder.essentials === null ? 'Cannot yet determine' : formatMoney(remainder.essentials)],
    ['Required debt payments per month', `${formatMoney(remainder.payments)}${remainder.unknownPayments ? ' plus payments not known yet' : ''}`],
    ['Money left over in a typical month', remainderText(remainder)],
    stressed ? ['In a lower-income or higher-cost month', remainderText(stressed)] : null,
    ['Reliably available each month', capacity.amount === null ? 'No reliable amount yet' : formatMoney(capacity.amount)],
    ['Emergency savings not already needed', formatMoney(starter.uncommitted)],
    [`Starter cushion (${formatMoney(starter.reference)})`, starterStatus],
    ['Full emergency reserve reference', reserve.low === null ? 'Cannot yet determine' : `${formatMoney(reserve.low)} to ${formatMoney(reserve.high)}`],
    ['Emergency savings would cover', describeMonths(reserve.coverageMonths)]
  ].filter(Boolean);
  const tbody = clear(document.getElementById('numbers'));
  for (const [label, value] of rows) tbody.append(el('tr', {}, [el('th', { scope: 'row', text: label }), el('td', { text: value })]));
  if (remainder.beforeTaxIncome) tbody.append(el('tr', {}, [el('td', { colspan: '2', className: 'hint', text: 'Some income was entered before taxes, so the amount you receive may be lower.' })]));
  if (capacity.reasons.length > 0) {
    tbody.append(el('tr', {}, [el('td', { colspan: '2', className: 'hint', text: capacity.reasons.join(' ') })]));
  }
}

function debtName(debt) {
  return debt.label || debt.type;
}

function renderStrategies() {
  const { strategies } = assessment;
  const hasDebts = profile.debts.length > 0;
  document.getElementById('strategy-section').hidden = !hasDebts;
  if (!hasDebts) return;
  const container = clear(document.getElementById('strategies'));
  const fieldset = el('fieldset', {}, [el('legend', { text: 'Strategy for paying extra toward debt' })]);
  for (const key of ['avalanche', 'snowball', 'hybrid']) {
    const strategy = strategies[key];
    const id = `strategy-${key}`;
    const radio = el('input', { type: 'radio', name: 'strategy', id, value: key, checked: assessment.preferred === key });
    const order = strategy.order.length > 0
      ? el('ol', {}, strategy.order.map((debt) => el('li', { text: `${debtName(debt)}: ${formatMoney(debt.balance)} at ${formatRate(debt.apr)}` })))
      : el('p', { text: 'Not enough information to order your debts with this strategy yet.' });
    const unplaced = strategy.unplaced.length > 0
      ? el('ul', { className: 'hint' }, strategy.unplaced.map((entry) => el('li', { text: `${debtName(entry.debt)} is not placed: ${entry.reason}` })))
      : null;
    fieldset.append(el('div', { className: 'strategy' }, [
      el('div', { className: 'option' }, [radio, el('label', { for: id, text: strategyNames[key] })]),
      order,
      unplaced
    ]));
  }
  container.append(fieldset);
  if (strategies.excluded.length > 0) {
    container.append(el('p', { className: 'hint', text: `${strategies.excluded.map((entry) => debtName(entry.debt)).join(', ')}: ${strategies.excluded[0].reason}` }));
  }
  container.append(el('p', { className: 'hint', text: `${strategyNames.urgency}: when a missed payment could cause a serious consequence, that debt comes first regardless of the order above.` }));
  fieldset.addEventListener('change', (event) => {
    assessment.preferred = event.target.value;
    renderRecommendation();
  });
}

function renderRecommendation() {
  recommendation = buildRecommendation(assessment);
  document.getElementById('recommendation-title').textContent = recommendation.title;
  document.getElementById('recommendation-summary').textContent = recommendation.summary;
  const actions = clear(document.getElementById('proposed-actions'));
  recommendation.actions.forEach((action, index) => {
    const id = `action-${index}`;
    actions.append(el('div', { className: 'option' }, [
      el('input', { type: 'checkbox', id, value: String(index), checked: true }),
      el('label', { for: id, text: action.title })
    ]));
  });
  renderDecision();
}

function renderDecision() {
  const current = activePlan(plan);
  const box = clear(document.getElementById('current-plan'));
  if (!current) return;
  const same = current.signature === planSignature(assessment, recommendation);
  box.append(el('p', {}, [el('strong', { text: 'Your Active Plan: ' }), current.title]));
  box.append(el('p', {
    text: same
      ? 'This recommendation matches your Active Plan. Accepting again records a new version with today\'s date.'
      : 'This recommendation is different from your Active Plan. Your Active Plan stays in place unless you accept this one.'
  }));
  document.getElementById('keep-link').textContent = 'Keep My Current Plan';
}

async function acceptPlan(event) {
  event.preventDefault();
  const button = document.getElementById('accept-button');
  button.disabled = true;
  const chosen = [...document.querySelectorAll('#proposed-actions input:checked')].map((box) => recommendation.actions[Number(box.value)]);
  const version = {
    id: newId(),
    acceptedAt: new Date().toISOString(),
    focus: assessment.focus,
    title: recommendation.title,
    summary: recommendation.summary,
    strategy: recommendation.strategy,
    steps: recommendation.actions.map((action) => action.title),
    signature: planSignature(assessment, recommendation)
  };
  try {
    plan.versions.push(version);
    plan.declined = null;
    await savePlan(plan);
    const failed = [];
    for (const action of chosen) {
      try {
        await api('/api/actions', { method: 'POST', body: { title: action.title, category: action.category } });
      } catch {
        failed.push(action.title);
      }
    }
    if (failed.length > 0) {
      showMessage(message, `Your plan was accepted, but ${failed.length} Action Item(s) could not be saved. You can add them on the Action Items page.`, 'error');
      button.disabled = false;
      return;
    }
    location.assign('/dashboard?accepted=1');
  } catch (err) {
    showMessage(message, err.message, 'error');
    button.disabled = false;
  }
}

async function start() {
  if (!(await requireVault())) return;
  [profile, plan] = await Promise.all([loadProfile(), loadPlan()]);
  const quick = await loadQuick();
  if (profile.income.length === 0 && profile.expenses.length === 0) {
    showMessage(message, 'Add your income and essential expenses to your Financial Profile to see your assessment.', 'info');
    message.append(el('p', {}, [el('a', { className: 'button', href: '/profile', text: 'Go to My Financial Profile' })]));
    return;
  }
  assessment = assess(profile, quick);
  document.getElementById('focus-name').textContent = assessment.focus ? focusNames[assessment.focus] : 'No single focus right now';
  document.getElementById('focus-description').textContent = assessment.focus
    ? focusDescriptions[assessment.focus]
    : 'Your assessment does not point to one focus yet. See the starting point below.';

  if (assessment.concerns.length > 0) {
    document.getElementById('concerns-section').hidden = false;
    document.getElementById('concerns').append(...assessment.concerns.map((concern) =>
      el('li', {}, [el('strong', { text: concern.title }), ` ${concern.detail}`])));
  }
  const findings = document.getElementById('findings');
  for (const [key, value] of Object.entries(assessment.findings)) findings.append(el('li', { text: findingText[key][value] }));

  renderNumbers();
  renderStrategies();
  renderRecommendation();
  document.getElementById('goal').textContent = optionLabel(preferenceFields[0], profile.preferences.goal)
    || goalLabel(quick?.answers?.q8) || 'You have not chosen a goal yet.';
  if (assessment.toConfirm.length > 0) {
    document.getElementById('confirm-section').hidden = false;
    document.getElementById('to-confirm').append(...assessment.toConfirm.map((item) => el('li', { text: item })));
  }
  document.getElementById('accept-form').addEventListener('submit', acceptPlan);
  document.getElementById('assessment').hidden = false;
}

start().catch((err) => showMessage(message, err.message, 'error'));
