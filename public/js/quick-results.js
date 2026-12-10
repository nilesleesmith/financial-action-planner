import { el, showMessage, requireVault, loadRecord } from './page.js';
import { quickAssessmentConcerns } from './finance.js';
import { focusNames, focusDescriptions } from './recommendations.js';
import { goalLabel } from './questions.js';

const message = document.getElementById('results-message');

// A provisional focus from qualitative answers only. No amounts are inferred from these answers.
function provisionalFocus(answers) {
  const reasons = [];
  const concerns = quickAssessmentConcerns({ answers });
  if (concerns.length > 0) {
    reasons.push('You described a situation that could affect an essential need soon.');
    return { focus: 'protecting-essentials', concerns, reasons };
  }
  if (['not-always', 'usually-not'].includes(answers.q2)) reasons.push('Your income does not always cover your essential expenses.');
  if (['not-always', 'no'].includes(answers.q3)) reasons.push('Keeping up with minimum debt payments is not always possible.');
  if (reasons.length > 0) return { focus: 'building-stability', concerns, reasons };

  if (['small', 'no'].includes(answers.q5)) reasons.push('You have little or no money set aside for unexpected expenses.');
  if (['a-lot', 'severely'].includes(answers.q6)) reasons.push('Debt payments use much of what is left after essentials.');
  if (reasons.length > 0) return { focus: 'creating-breathing-room', concerns, reasons };

  const unsureCount = Object.values(answers).filter((answer) => answer === 'unsure').length;
  if (unsureCount >= 3) {
    reasons.push('Several answers were "I\'m not sure," so your Financial Profile will help clarify your situation.');
    return { focus: null, concerns, reasons };
  }
  if (answers.q6 !== 'no-debt') {
    reasons.push('Your essentials and required payments appear to be covered, with some cushion for surprises.');
    return { focus: 'reducing-debt', concerns, reasons };
  }
  reasons.push('Your essentials appear covered and you reported no current debt.');
  return { focus: null, concerns, reasons };
}

async function start() {
  if (!(await requireVault())) return;
  const quick = await loadRecord('quick');
  if (!quick?.completedAt) {
    showMessage(message, 'Please finish the Quick Assessment first.', 'info');
    message.append(el('p', {}, [el('a', { className: 'button', href: '/assessment', text: 'Go to the Quick Assessment' })]));
    return;
  }
  const result = provisionalFocus(quick.answers);
  document.getElementById('focus-name').textContent = result.focus ? focusNames[result.focus] : 'No single focus yet';
  document.getElementById('focus-description').textContent = result.focus
    ? focusDescriptions[result.focus]
    : 'Your Financial Profile will help us understand where to start.';
  if (result.concerns.length > 0) {
    document.getElementById('concerns-section').hidden = false;
    document.getElementById('concerns').append(...result.concerns.map((concern) => el('li', { text: concern.title })));
  }
  document.getElementById('reasons').append(...result.reasons.map((reason) => el('li', { text: reason })));
  document.getElementById('goal').textContent = goalLabel(quick.answers.q8) || 'You did not choose a goal yet.';
  document.getElementById('results').hidden = false;
}

start().catch((err) => showMessage(message, err.message, 'error'));
