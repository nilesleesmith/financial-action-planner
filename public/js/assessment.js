import { el, clear, showMessage, requireVault, loadRecord, saveRecord } from './page.js';
import { questions, sections, applicableFollowUps } from './questions.js';

const form = document.getElementById('question-form');
const message = document.getElementById('assessment-message');
const optionsBox = document.getElementById('options');
let answers = {};
let steps = [];
let position = 0;

// The ordered list of steps follows the current answers, so changing an answer updates later follow-ups.
function buildSteps() {
  const list = [];
  questions.forEach((question, index) => {
    list.push({ question, primary: index + 1 });
    const followUps = applicableFollowUps(question, answers);
    followUps.forEach((followUp, followIndex) => {
      list.push({ question: { type: 'single', exclusive: [], ...followUp }, primary: index + 1, followUp: followIndex + 1, followTotal: followUps.length, parent: question });
    });
  });
  return list;
}

function render() {
  steps = buildSteps();
  const step = steps[position];
  const { question } = step;
  const parent = step.parent || question;
  let progress = `${sections[parent.section]}: Primary question ${step.primary} of 8`;
  if (step.followUp) progress += `, follow-up ${step.followUp} of ${step.followTotal}`;
  document.getElementById('progress').textContent = progress;
  document.getElementById('question-text').textContent = question.text;
  document.getElementById('question-hint').textContent = question.hint || (question.type === 'multi' ? 'Select all that apply.' : '');
  document.getElementById('why-text').textContent = question.why || parent.why;
  document.getElementById('back-button').hidden = position === 0;
  document.getElementById('next-button').textContent = position === steps.length - 1 ? 'See My Results' : 'Continue';

  clear(optionsBox);
  const current = answers[question.id];
  question.options.forEach((option, index) => {
    const id = `${question.id}-${index}`;
    const checked = Array.isArray(current) ? current.includes(option.value) : current === option.value;
    const input = el('input', {
      type: question.type === 'multi' ? 'checkbox' : 'radio',
      name: question.id, id, value: option.value, checked
    });
    optionsBox.append(el('div', { className: 'option' }, [input, el('label', { for: id, text: option.label })]));
  });
  if (position > 0) document.getElementById('question-text').focus();
}

// "None of these" cannot be combined with any other choice.
optionsBox.addEventListener('change', (event) => {
  const step = steps[position];
  const exclusive = step.question.exclusive || [];
  if (event.target.type !== 'checkbox' || !event.target.checked) return;
  for (const box of optionsBox.querySelectorAll('input[type="checkbox"]')) {
    if (box === event.target) continue;
    if (exclusive.includes(event.target.value) || exclusive.includes(box.value)) box.checked = false;
  }
});

function readAnswer(question) {
  const checked = [...optionsBox.querySelectorAll('input:checked')].map((input) => input.value);
  return question.type === 'multi' ? checked : checked[0];
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const { question } = steps[position];
  const answer = readAnswer(question);
  if (!answer || answer.length === 0) {
    showMessage(message, 'Please choose an answer. If you are not sure, choose "I\'m not sure."', 'error');
    return;
  }
  showMessage(message, '');
  answers[question.id] = answer;
  steps = buildSteps();
  const kept = new Set(steps.map((step) => step.question.id));
  for (const key of Object.keys(answers)) if (!kept.has(key)) delete answers[key];

  const finished = position === steps.length - 1;
  try {
    await saveRecord('quick', { answers, completedAt: finished ? new Date().toISOString() : null });
  } catch (err) {
    showMessage(message, err.message, 'error');
    return;
  }
  if (finished) {
    location.assign('/assessment/results');
    return;
  }
  position += 1;
  render();
});

document.getElementById('back-button').addEventListener('click', () => {
  if (position === 0) return;
  showMessage(message, '');
  position -= 1;
  render();
});

async function start() {
  if (!(await requireVault())) return;
  const stored = await loadRecord('quick');
  answers = stored?.answers || {};
  render();
}

start().catch((err) => showMessage(message, err.message, 'error'));
