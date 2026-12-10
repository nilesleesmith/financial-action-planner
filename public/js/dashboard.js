import { el, showMessage, requireVault, api } from './page.js';
import { loadProfile, loadQuick, loadPlan, savePlan, activePlan } from './records.js';
import { assess } from './finance.js';
import { buildRecommendation, focusNames, planSignature } from './recommendations.js';
import { formatDate } from './format.js';

const message = document.getElementById('dashboard-message');

function renderGettingStarted(quick, profile) {
  const steps = [
    ['Complete the Quick Assessment', '/assessment', Boolean(quick?.completedAt)],
    ['Add your Financial Profile', '/profile', profile.income.length > 0],
    ['Review your Financial Assessment and choose a plan', '/plan', false]
  ];
  const list = document.getElementById('start-steps');
  for (const [label, href, done] of steps) {
    list.append(el('li', {}, [el('a', { href, text: label }), done ? ' (done)' : '']));
  }
  document.getElementById('getting-started').hidden = false;
}

function renderPlan(plan, current) {
  document.getElementById('plan-title').textContent = current.title;
  document.getElementById('plan-summary').textContent = current.summary;
  const focus = current.focus ? `Current Focus when accepted: ${focusNames[current.focus]}. ` : '';
  document.getElementById('plan-meta').textContent = `${focus}Accepted ${formatDate(current.acceptedAt)}.`;
  document.getElementById('plan-steps').append(...current.steps.map((step) => el('li', { text: step })));
  document.getElementById('plan-section').hidden = false;

  const earlier = plan.versions.slice(0, -1).reverse();
  if (earlier.length > 0) {
    document.getElementById('history').append(...earlier.map((version) =>
      el('li', { text: `${version.title} (accepted ${formatDate(version.acceptedAt)})` })));
    document.getElementById('history-section').hidden = false;
  }
}

// Reassessment proposes a change; the Active Plan changes only if the user accepts the new one.
function renderUpdate(plan, current, assessment, recommendation) {
  const signature = planSignature(assessment, recommendation);
  if (signature === current.signature || plan.declined === signature) return;
  document.getElementById('update-text').textContent = 'Based on your latest Financial Profile, the planner would now recommend something different. Your Active Plan has not changed.';
  document.getElementById('update-current').textContent = current.title;
  document.getElementById('update-proposed').textContent = `${recommendation.title}${assessment.focus ? ` (${focusNames[assessment.focus]})` : ''}`;
  document.getElementById('update-section').hidden = false;
  document.getElementById('keep-plan').addEventListener('click', async () => {
    plan.declined = signature;
    await savePlan(plan);
    document.getElementById('update-section').hidden = true;
    showMessage(message, 'Your current plan stays in place. We will let you know if your situation changes again.', 'success');
  });
}

async function renderNextActions() {
  try {
    const { items } = await api('/api/actions');
    const open = items.filter((item) => item.status === 'active')
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
      .slice(0, 5);
    if (open.length === 0) return;
    document.getElementById('next-actions').append(...open.map((item) =>
      el('li', {}, [el('span', { text: item.title }), item.dueDate ? el('span', { className: 'hint', text: `Due ${formatDate(`${item.dueDate}T12:00:00`)}` }) : null])));
    document.getElementById('next-actions-section').hidden = false;
  } catch (err) {
    showMessage(message, `Your Action Items could not be loaded right now. ${err.message}`, 'error');
  }
}

async function start() {
  if (!(await requireVault())) return;
  const [profile, quick, plan] = await Promise.all([loadProfile(), loadQuick(), loadPlan()]);
  if (new URLSearchParams(location.search).get('accepted')) showMessage(message, 'Your plan has been accepted.', 'success');
  const current = activePlan(plan);
  if (!current) {
    renderGettingStarted(quick, profile);
  } else {
    renderPlan(plan, current);
    if (profile.income.length > 0 || profile.expenses.length > 0) {
      const assessment = assess(profile, quick);
      renderUpdate(plan, current, assessment, buildRecommendation(assessment));
    }
  }
  await renderNextActions();
}

start().catch((err) => showMessage(message, err.message, 'error'));
