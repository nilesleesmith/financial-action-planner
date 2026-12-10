// Turns an assessment into one primary recommendation and a short list of proposed actions.
// Proposals are suggestions only; nothing becomes part of the Active Plan until the user accepts it.

import { strategyNames } from './finance.js';
import { formatMoney } from './format.js';

export const focusNames = {
  'protecting-essentials': 'Protecting Essentials',
  'building-stability': 'Building Stability',
  'creating-breathing-room': 'Creating Breathing Room',
  'reducing-debt': 'Reducing Debt'
};

export const focusDescriptions = {
  'protecting-essentials': 'Something may need attention soon. The first step is protecting housing, utilities, food, health, or income.',
  'building-stability': 'Your regular income does not currently cover your essential costs and required payments. The first step is closing that gap.',
  'creating-breathing-room': 'Your essentials are covered, but there is little room for surprises. The first step is building a small cushion.',
  'reducing-debt': 'Your essentials and required payments are covered, with money reliably left over. You can put extra toward debt.'
};

const confirmMessages = {
  sustainability: 'We need a few more details before we can tell whether your income covers your essential costs and required payments.',
  resilience: 'We need to know more about your savings before we can recommend a starting point.',
  flexibility: 'We need a few more details before we can tell how much money is reliably left over each month.'
};

function proposal(title, category) {
  return { title, category };
}

export function buildRecommendation(assessment) {
  const { focus, concerns, capacity, starter, strategies, preferred, toConfirm } = assessment;

  if (!focus) {
    const message = assessment.confirmFirst
      ? confirmMessages[assessment.confirmFirst]
      : 'Your essentials and required payments are covered, and you have no current debt to reduce. Keep your plan steady and review it when something changes.';
    return {
      title: assessment.confirmFirst ? 'Confirm the missing information first' : 'Keep your current direction',
      summary: message,
      actions: toConfirm.slice(0, 3).map((item) => proposal(`Find: ${item}`, 'information')),
      strategy: null
    };
  }

  if (focus === 'protecting-essentials') {
    const first = concerns[0];
    return {
      title: `Address "${first.title}" first`,
      summary: `Contact the provider or lender to ask about arrangements, and look for assistance programs that cover this need. Keep making essential payments where you can.`,
      actions: concerns.slice(0, 3).map((concern) => proposal(`Contact the provider about: ${concern.title}`, 'essential'))
        .concat([proposal('Look for assistance programs on the Explore Financial Resources page', 'essential')]),
      strategy: 'urgency'
    };
  }

  if (focus === 'building-stability') {
    return {
      title: 'Close the gap between income and essential costs',
      summary: 'Review essential costs that can be lowered, ask lenders about payment arrangements, and check assistance programs. Avoid taking on new recurring payments until the gap is closed.',
      actions: [
        proposal('Review essential expenses for costs that can be lowered', 'planning'),
        proposal('Ask lenders about payment arrangements or hardship programs', 'debt'),
        proposal('Check assistance programs you may qualify for', 'essential')
      ],
      strategy: null
    };
  }

  if (focus === 'creating-breathing-room') {
    const gap = starter.uncommitted === null ? null : Math.max(0, starter.reference - starter.uncommitted);
    const monthly = capacity.amount && capacity.amount > 0 ? ` About ${formatMoney(capacity.amount)} a month appears reliably available.` : '';
    return {
      title: `Build a starter cushion of ${formatMoney(starter.reference)}`,
      summary: `A small cushion helps prevent a surprise expense from becoming new debt.${gap ? ` You are about ${formatMoney(gap)} away.` : ''}${monthly} Keep paying all required minimums.`,
      actions: [
        proposal(`Set aside money toward a ${formatMoney(starter.reference)} starter cushion`, 'savings'),
        proposal('Keep all required minimum payments current', 'debt')
      ],
      strategy: null
    };
  }

  const strategy = strategies[preferred];
  const target = strategy.order[0];
  const targetName = target ? target.label || target.type : 'your first debt';
  return {
    title: `Put extra money toward ${targetName}`,
    summary: `Using ${strategyNames[preferred]}, pay all required minimums and put about ${formatMoney(capacity.amount)} a month extra toward ${targetName}. When it is paid off, move that amount to the next debt.`,
    actions: [
      proposal(`Pay an extra ${formatMoney(capacity.amount)} toward ${targetName} each month`, 'debt'),
      proposal('Keep all other required minimum payments current', 'debt')
    ],
    strategy: preferred
  };
}

// A short signature used to tell whether a new recommendation differs from the accepted plan.
export function planSignature(assessment, recommendation) {
  return [assessment.focus || 'none', recommendation.title].join('|');
}
