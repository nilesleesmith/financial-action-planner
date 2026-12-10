// Field definitions for the Financial Profile sections. Money is stored in cents; blank means not known.

import { questions } from './questions.js';

const frequency = {
  name: 'frequency', label: 'How often', type: 'select',
  options: [
    ['monthly', 'Monthly'], ['twice-monthly', 'Twice a month'], ['biweekly', 'Every 2 weeks'], ['weekly', 'Weekly'],
    ['quarterly', 'Every 3 months'], ['yearly', 'Yearly'], ['irregular', 'Irregular or it varies'], ['unsure', "I'm not sure"]
  ]
};

const certainty = (name = 'certainty', label = 'How sure are you of this amount?') => ({
  name, label, type: 'select',
  options: [['exact', 'Exact'], ['estimated', 'Estimated'], ['unknown', "I'm not sure"]]
});

export const sections = [
  {
    key: 'income',
    title: 'Income',
    intro: 'Add each source of money you regularly receive. Use the amount you actually receive when you know it.',
    itemName: 'income source',
    fields: [
      {
        name: 'source', label: 'Type of income', type: 'select',
        options: [
          ['full-time', 'Full-time job'], ['part-time', 'Part-time job'], ['freelance', 'Freelance or contract work'],
          ['benefits', 'Benefits or assistance'], ['retirement', 'Pension or retirement income'],
          ['support', 'Support payments'], ['other', 'Another source']
        ]
      },
      { name: 'label', label: 'Name for this income (optional)', type: 'text', hint: 'For example, "Main job".' },
      { name: 'amount', label: 'Amount each time you are paid', type: 'money' },
      frequency,
      {
        name: 'basis', label: 'Is this amount before or after taxes and deductions?', type: 'select',
        options: [['after', 'After taxes and deductions: the amount you actually receive'], ['before', 'Before taxes and deductions'], ['unsure', "I'm not sure"]]
      },
      certainty(),
      {
        name: 'variability', label: 'How much does this income usually change?', type: 'select',
        options: [['same', 'It stays about the same'], ['little', 'It changes a little'], ['lot', 'It changes a lot']]
      },
      {
        name: 'lowerAmount', label: 'Lower amount you might receive in a typical low period', type: 'money',
        hint: 'Use the same schedule as above. Leave blank if you do not know.', showWhen: (item) => item.variability === 'lot'
      }
    ],
    summary: (item, format) => `${item.label || optionLabel(sections[0].fields[0], item.source)}: ${format.money(item.amount)} ${optionLabel(frequency, item.frequency).toLowerCase()}`
  },
  {
    key: 'expenses',
    title: 'Essential Expenses',
    intro: 'Add the regular costs you need to live and work. Minimum debt payments go in the Debts section, so do not add them here.',
    itemName: 'essential expense',
    fields: [
      {
        name: 'type', label: 'Type of expense', type: 'select',
        options: [
          ['housing', 'Housing (rent or mortgage)'], ['utilities', 'Utilities'], ['food', 'Food and groceries'],
          ['transportation', 'Transportation'], ['insurance', 'Insurance'], ['medical', 'Medical'],
          ['childcare', 'Childcare or dependent care'], ['phone', 'Phone and internet'], ['other', 'Another essential expense']
        ]
      },
      { name: 'label', label: 'Name for this expense (optional)', type: 'text' },
      { name: 'amount', label: 'Usual amount', type: 'money' },
      frequency,
      certainty(),
      {
        name: 'varies', label: 'Does this amount change during the year?', type: 'select',
        options: [['no', 'No'], ['little', 'A little'], ['lot', 'A lot']]
      },
      {
        name: 'higherAmount', label: 'Higher amount in a costly period', type: 'money',
        hint: 'For example, winter heating. Leave blank if you do not know.', showWhen: (item) => item.varies && item.varies !== 'no'
      }
    ],
    summary: (item, format) => `${item.label || optionLabel(sections[1].fields[0], item.type)}: ${format.money(item.amount)} ${optionLabel(frequency, item.frequency).toLowerCase()}`
  },
  {
    key: 'bills',
    title: 'Important Bills & Commitments',
    intro: 'List bills that are due soon, past due, or could lead to a serious consequence such as a shutoff, eviction, or repossession. Regular monthly costs belong in Essential Expenses.',
    itemName: 'bill',
    fields: [
      {
        name: 'type', label: 'Type of bill', type: 'select',
        options: [
          ['rent', 'Rent or mortgage'], ['electric', 'Electricity'], ['heat', 'Gas or heating'], ['water', 'Water'],
          ['phone', 'Phone or internet'], ['insurance', 'Insurance'], ['legal', 'Court-ordered or legally required payment'],
          ['medical', 'Medical bill'], ['other', 'Another bill']
        ]
      },
      { name: 'label', label: 'Name for this bill (optional)', type: 'text' },
      { name: 'amountDue', label: 'Amount due', type: 'money' },
      { name: 'dueDate', label: 'Due date (optional)', type: 'date' },
      {
        name: 'status', label: 'Payment status', type: 'select',
        options: [['current', 'Current'], ['partly-past-due', 'Partly past due'], ['past-due', 'Fully past due'], ['unsure', "I'm not sure"]]
      },
      {
        name: 'pastDueAmount', label: 'Amount past due', type: 'money',
        showWhen: (item) => item.status === 'past-due' || item.status === 'partly-past-due'
      },
      {
        name: 'consequence', label: 'Could this bill lead to a serious consequence, such as a shutoff or eviction?', type: 'select',
        options: [
          ['none', 'No'], ['possible', 'It might, but I have not received a notice'],
          ['notice', 'I received a warning or notice'], ['happened', 'It has already happened'], ['unsure', "I'm not sure"]
        ]
      },
      {
        name: 'timing', label: 'When does this need attention?', type: 'select',
        options: [['now', 'Now'], ['soon', 'Soon'], ['later', 'It is important, but not urgent'], ['unsure', "I'm not sure"]],
        showWhen: (item) => item.consequence && item.consequence !== 'none'
      }
    ],
    summary: (item, format) => `${item.label || optionLabel(sections[2].fields[0], item.type)}: ${format.money(item.amountDue)} due, ${optionLabel(sections[2].fields[4], item.status).toLowerCase()}`
  },
  {
    key: 'debts',
    title: 'Debts',
    intro: 'Add each debt separately. Do not enter account numbers. If you do not know a number, leave it blank.',
    itemName: 'debt',
    fields: [
      {
        name: 'type', label: 'Type of debt', type: 'select',
        options: [
          ['credit-card', 'Credit card'], ['personal-loan', 'Personal loan'], ['vehicle-loan', 'Vehicle loan'],
          ['payday', 'Payday loan'], ['title-loan', 'Vehicle title loan'], ['student-loan', 'Student loan'],
          ['mortgage', 'Home loan or mortgage'], ['medical', 'Medical debt'], ['bnpl', 'Buy now, pay later payment plan'],
          ['family', 'Money borrowed from family or friends'], ['other', 'Other debt']
        ]
      },
      { name: 'label', label: 'Name for this debt (optional)', type: 'text', hint: 'For example, "Store card". Do not enter an account number.' },
      { name: 'balance', label: 'Current balance', type: 'money' },
      certainty('balanceCertainty', 'How sure are you of the balance?'),
      {
        name: 'aprKnown', label: 'Do you know the interest rate (APR)?', type: 'select',
        options: [['known', 'Yes'], ['unknown', "No, I'm not sure"], ['none', 'This debt does not charge interest']]
      },
      { name: 'apr', label: 'Interest rate (APR) in percent', type: 'rate', showWhen: (item) => item.aprKnown === 'known' },
      { name: 'minimum', label: 'Required minimum payment', type: 'money' },
      certainty('minimumCertainty', 'How sure are you of the payment?'),
      frequency,
      {
        name: 'status', label: 'Payment status', type: 'select',
        options: [['current', 'Up to date'], ['behind', 'Behind'], ['not-required', 'No payment is currently required'], ['unsure', "I'm not sure"]]
      },
      {
        name: 'seriousWarning', label: 'Has the lender warned about a serious consequence, such as repossession or legal action?', type: 'select',
        options: [['no', 'No'], ['yes', 'Yes'], ['unsure', "I'm not sure"]], showWhen: (item) => item.status === 'behind'
      }
    ],
    summary: (item, format) => `${item.label || optionLabel(sections[3].fields[0], item.type)}: balance ${format.money(item.balance)}, rate ${format.rate(item.aprKnown === 'known' ? item.apr : null)}, payment ${format.money(item.minimum)}`
  },
  {
    key: 'needs',
    title: 'Savings and Emergency Preparedness',
    intro: 'Tell us about money you have set aside, and any significant essential expense you expect soon, such as a car repair.',
    itemName: 'upcoming essential expense',
    fields: [
      { name: 'label', label: 'What is the expense?', type: 'text', required: true },
      { name: 'amount', label: 'Expected cost', type: 'money' },
      { name: 'setAside', label: 'Amount already set aside for it', type: 'money' },
      {
        name: 'withinMonths', label: 'When do you expect it?', type: 'select',
        options: [['1', 'Within 1 month'], ['2', 'Within 2 months'], ['3', 'Within 3 months'], ['6', 'Within 6 months'], ['12', 'Within a year']]
      }
    ],
    summary: (item, format) => `${item.label}: ${format.money(item.amount)} within ${item.withinMonths} month${item.withinMonths === 1 ? '' : 's'}`
  }
];

export const savingsFields = [
  { name: 'emergency', label: 'Emergency savings', type: 'money', hint: 'Money set aside for unexpected essential expenses or a loss of income.' },
  certainty('emergencyCertainty', 'How sure are you of your emergency savings?'),
  { name: 'committed', label: 'Part of your emergency savings already needed for something specific', type: 'money', hint: 'Leave blank if none.' },
  { name: 'general', label: 'Other savings for planned goals', type: 'money', hint: 'Do not include money already counted as emergency savings.' },
  {
    name: 'access', label: 'How quickly could you use your emergency savings?', type: 'select',
    options: [['fast', 'Right away or within 1 day'], ['days', 'Within a few days'], ['longer', 'It would take longer'], ['mixed', 'Some sooner than the rest']]
  }
];

export const preferenceFields = [
  {
    name: 'goal', label: 'What would you most like help with right now?', type: 'select',
    options: questions[7].options.filter((option) => !['unsure', 'other'].includes(option.value)).map((option) => [option.value, option.label])
  },
  {
    name: 'repayment', label: 'When paying down debt, what matters most to you?', type: 'select',
    hint: 'Your answer is a preference, not a commitment.',
    options: [
      ['interest', 'Reducing interest and borrowing costs'], ['smaller', 'Paying off smaller debts sooner'],
      ['balance', 'Balancing borrowing costs with paying off debts'], ['compare', "I'd like to compare the options before deciding"]
    ]
  }
];

export function optionLabel(field, value) {
  const match = field.options.find(([optionValue]) => optionValue === value);
  return match ? match[1] : '';
}
