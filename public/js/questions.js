// Quick Assessment: eight primary questions in three sections, with answer-specific follow-ups.
// Follow-ups do not count toward the eight primary questions.

const unsure = { value: 'unsure', label: "I'm not sure" };
const yesNoUnsure = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, unsure];

export const sections = ['Your Situation', 'Debt & Savings', 'Your Goals'];

export const questions = [
  {
    id: 'q1',
    section: 0,
    type: 'multi',
    text: 'Are you having difficulty paying for or maintaining any of these essential needs right now?',
    hint: 'Select all that apply.',
    why: 'Essential needs come first. If one is at risk, the planner focuses on protecting it before anything else.',
    exclusive: ['none'],
    options: [
      { value: 'housing', label: 'Housing, such as rent or mortgage' },
      { value: 'utilities', label: 'Electricity, heat, water, or other essential utilities' },
      { value: 'food', label: 'Food' },
      { value: 'medical', label: 'Necessary medical care or medication' },
      { value: 'transport', label: 'Transportation needed for work or income' },
      { value: 'other', label: 'Another essential need' },
      { value: 'none', label: 'None of these' },
      unsure
    ],
    followUps: [
      {
        id: 'q1f_housing', when: { q1: 'housing' },
        text: 'Has this difficulty put your housing at risk, or do you think it may soon?',
        options: [{ value: 'yes', label: 'Yes' }, { value: 'possibly', label: 'Possibly' }, { value: 'no', label: 'No' }, unsure]
      },
      {
        id: 'q1f_utilities', when: { q1: 'utilities' },
        text: 'Are any essential utilities disconnected now or at risk of being shut off?',
        options: [
          { value: 'disconnected', label: 'Already disconnected' },
          { value: 'notice', label: 'I received a shutoff notice or warning' },
          { value: 'behind', label: 'I am behind, but I have not received a shutoff notice' },
          { value: 'no', label: 'No' },
          unsure
        ]
      },
      {
        id: 'q1f_food', when: { q1: 'food' },
        text: 'Are you currently unable to get enough food for yourself or the people you are responsible for?',
        options: [{ value: 'yes', label: 'Yes' }, { value: 'sometimes', label: 'Sometimes' }, { value: 'no', label: 'No' }, unsure]
      },
      {
        id: 'q1f_medical', when: { q1: 'medical' },
        text: 'Are you delaying or going without necessary medical care or medication because of cost?',
        options: [{ value: 'yes', label: 'Yes' }, { value: 'sometimes', label: 'Sometimes' }, { value: 'no', label: 'No' }, unsure]
      },
      {
        id: 'q1f_transport', when: { q1: 'transport' },
        text: 'Would losing access to your current transportation make it difficult or impossible for you to keep working or earning income?',
        options: yesNoUnsure
      },
      {
        id: 'q1f_transport_alternative', when: { q1f_transport: 'yes' },
        text: 'Do you have a practical alternative way to get to work?',
        options: [
          { value: 'reliable', label: 'Yes, reliably' },
          { value: 'sometimes', label: 'Sometimes' },
          { value: 'no', label: 'No' },
          unsure
        ]
      }
    ]
  },
  {
    id: 'q2',
    section: 0,
    type: 'single',
    text: 'Does your income usually cover the essential expenses you need to pay each month?',
    why: 'This shows whether your regular income can support your essential costs.',
    options: [
      { value: 'left-over', label: 'Yes, with money left over' },
      { value: 'little-left', label: 'Yes, but with very little left over' },
      { value: 'not-always', label: 'Not always' },
      { value: 'usually-not', label: 'Usually not' },
      unsure
    ],
    followUps: [
      {
        id: 'q2f_unexpected', when: { q2: 'little-left' },
        text: 'How often do unexpected expenses make it difficult to cover your regular bills?',
        options: [
          { value: 'rarely', label: 'Rarely' }, { value: 'sometimes', label: 'Sometimes' }, { value: 'often', label: 'Often' },
          { value: 'most-months', label: 'Almost every month' }, unsure
        ]
      },
      {
        id: 'q2f_reasons', when: { q2: 'not-always' }, type: 'multi', exclusive: [],
        text: 'What usually makes it harder to cover everything?',
        options: [
          { value: 'income-changes', label: 'My income changes from month to month' },
          { value: 'expenses-change', label: 'My essential expenses change' },
          { value: 'debt-payments', label: 'Debt payments take up too much of the money I have available' },
          { value: 'unexpected', label: 'Unexpected expenses come up' },
          { value: 'overspending', label: 'I sometimes spend more than I planned' },
          { value: 'other', label: 'Another reason' },
          unsure
        ]
      },
      {
        id: 'q2f_frequency', when: { q2: 'usually-not' },
        text: 'Is this happening most months, or only during unusual months?',
        options: [{ value: 'most', label: 'Most months' }, { value: 'unusual', label: 'Only during unusual months' }, unsure]
      }
    ]
  },
  {
    id: 'q3',
    section: 0,
    type: 'single',
    text: 'Are you currently able to keep up with the minimum required payments on all of your debts?',
    why: 'Falling behind on required payments can lead to fees and serious consequences, so it affects what comes first.',
    options: [
      { value: 'yes', label: 'Yes, consistently' },
      { value: 'difficult', label: 'Usually, but it is difficult' },
      { value: 'not-always', label: 'Not always' },
      { value: 'no', label: 'No' },
      unsure
    ],
    followUps: [
      { id: 'q3f_behind', when: { q3: 'no' }, text: 'Are you currently behind on any required debt payments?', options: yesNoUnsure },
      {
        id: 'q3f_warning', when: { q3f_behind: 'yes' },
        text: 'Has a lender or creditor warned you about a serious consequence if you do not catch up?',
        options: yesNoUnsure
      }
    ]
  },
  {
    id: 'q4',
    section: 0,
    type: 'multi',
    text: 'Have any missed, late, or unaffordable payments created a situation that may need attention soon?',
    hint: 'Select all that apply.',
    why: 'Some situations have serious consequences or deadlines. The planner puts these first.',
    exclusive: ['none'],
    options: [
      { value: 'eviction', label: 'Risk of eviction or foreclosure' },
      { value: 'utility', label: 'Essential utility shutoff or disconnection' },
      { value: 'property', label: 'Risk of losing a vehicle or other important secured property' },
      { value: 'legal', label: 'Legal action, court involvement, or a legally required payment' },
      { value: 'coverage', label: 'Loss of insurance or another service needed for health, housing, or work' },
      { value: 'warning', label: 'A creditor or lender has given me a serious warning or notice' },
      { value: 'other', label: 'Another serious consequence' },
      { value: 'none', label: 'None of these' },
      unsure
    ],
    followUps: [
      {
        id: 'q4f_property', when: { q4: 'property' },
        text: 'Would losing this property affect your housing, health, safety, or ability to earn income?',
        options: yesNoUnsure
      }
    ]
  },
  {
    id: 'q5',
    section: 1,
    type: 'single',
    text: 'Do you currently have money set aside for unexpected essential expenses?',
    why: 'Even a small cushion can keep a surprise expense from becoming new debt.',
    options: [
      { value: 'enough', label: 'Yes, enough to handle at least one significant unexpected expense' },
      { value: 'small', label: 'Yes, but only a small amount' },
      { value: 'no', label: 'No' },
      unsure
    ],
    followUps: [
      {
        id: 'q5f_cover', when: { q5: 'small' },
        text: 'If an unexpected essential expense came up today, how much of it do you think your savings could cover?',
        options: [{ value: 'most', label: 'Most of it' }, { value: 'some', label: 'Some of it' }, { value: 'little', label: 'Very little of it' }, unsure]
      }
    ]
  },
  {
    id: 'q6',
    section: 1,
    type: 'single',
    text: 'How much do your debt payments affect your ability to cover expenses, save money, or make financial progress?',
    why: 'This helps the planner understand how much your debt is limiting what you can do.',
    options: [
      { value: 'little', label: 'Very little: my debt payments are manageable' },
      { value: 'somewhat', label: 'Somewhat: they limit what I can do financially' },
      { value: 'a-lot', label: 'A lot: they use most of the money I have left after essentials' },
      { value: 'severely', label: 'Severely: debt payments make it difficult to stay financially stable' },
      unsure,
      { value: 'no-debt', label: 'I do not currently have debt' }
    ],
    followUps: []
  },
  {
    id: 'q7',
    section: 1,
    type: 'single',
    text: 'How organized do you feel about your current finances?',
    why: 'If information is hard to find, gathering it may be a useful first step.',
    options: [
      { value: 'very', label: 'Very organized: I know what I owe, when payments are due, and where my money is going' },
      { value: 'mostly', label: 'Mostly organized: I understand most of it, but I sometimes lose track of details' },
      { value: 'somewhat', label: 'Somewhat disorganized: I often have to look things up or piece information together' },
      { value: 'very-dis', label: 'Very disorganized: I am missing important information or regularly lose track of bills and payments' },
      unsure
    ],
    followUps: []
  },
  {
    id: 'q8',
    section: 2,
    type: 'single',
    text: 'What would you most like help with right now?',
    why: 'Your goal is kept alongside the planner\'s findings. It does not override urgent needs, and it is never ignored.',
    options: [
      { value: 'current-bills', label: 'Getting current on essential bills or urgent payments' },
      { value: 'understand', label: 'Understanding where my money is going' },
      { value: 'organized', label: 'Getting organized and knowing what I owe' },
      { value: 'emergency-savings', label: 'Building emergency savings' },
      { value: 'reduce-debt', label: 'Reducing debt' },
      { value: 'which-debt', label: 'Choosing which debt to pay down first' },
      { value: 'monthly-plan', label: 'Creating a realistic monthly financial plan' },
      { value: 'stability', label: 'Improving my overall financial stability' },
      unsure,
      { value: 'other', label: 'Something else' }
    ],
    followUps: [
      {
        id: 'q8f_debt_choice', when: { q8: 'which-debt' },
        text: 'What matters most to you when choosing which debt to pay down first?',
        options: [
          { value: 'interest', label: 'Saving the most money on interest' },
          { value: 'smaller', label: 'Paying off a smaller balance sooner' },
          { value: 'consequence', label: 'Addressing the debt with the most serious consequences' },
          { value: 'recommend', label: 'I want the planner to recommend an approach' },
          unsure
        ]
      }
    ]
  }
];

export function answerMatches(answers, condition) {
  return Object.entries(condition).every(([key, value]) => {
    const answer = answers[key];
    return Array.isArray(answer) ? answer.includes(value) : answer === value;
  });
}

export function applicableFollowUps(question, answers) {
  return question.followUps.filter((followUp) => answerMatches(answers, followUp.when));
}

export function goalLabel(value) {
  const option = questions[7].options.find((item) => item.value === value);
  return option ? option.label : '';
}
