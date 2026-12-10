import { el, clear, showMessage, requireVault, newId } from './page.js';
import { loadProfile, saveProfile } from './records.js';
import { sections, savingsFields, preferenceFields, optionLabel } from './profile-fields.js';
import { formatMoney, formatRate, parseMoney, parseRate, centsToInput, rateToInput } from './format.js';
import { informationToConfirm } from './finance.js';

const titles = ['Income', 'Essential Expenses', 'Important Bills & Commitments', 'Debts', 'Savings and Emergency Preparedness', 'Your Preferences', 'Review & Confirm'];
const format = { money: formatMoney, rate: formatRate };
const message = document.getElementById('profile-message');
const body = document.getElementById('section-body');
let profile;
let current = 0;
let editing = null;

function fieldId(name) {
  return `field-${name}`;
}

// Builds one labeled input for a field definition, filled from the item's current value.
function buildField(field, item) {
  const id = fieldId(field.name);
  const value = item[field.name];
  let input;
  if (field.type === 'select') {
    input = el('select', { id, name: field.name }, field.options.map(([optionValue, label]) =>
      el('option', { value: optionValue, selected: String(value) === optionValue, text: label })));
  } else if (field.type === 'money') {
    input = el('input', { id, name: field.name, type: 'text', inputmode: 'decimal', autocomplete: 'off', className: 'input-money', value: centsToInput(value) });
  } else if (field.type === 'rate') {
    input = el('input', { id, name: field.name, type: 'text', inputmode: 'decimal', autocomplete: 'off', className: 'input-short', value: rateToInput(value) });
  } else {
    input = el('input', { id, name: field.name, type: field.type === 'date' ? 'date' : 'text', maxlength: '80', value: value || '' });
  }
  const hint = field.hint || (field.type === 'money' ? 'In dollars. Leave blank if you are not sure.' : '');
  if (hint) input.setAttribute('aria-describedby', `${id}-hint`);
  const wrapper = el('div', { className: 'field', 'data-field': field.name }, [
    el('label', { for: id, text: field.label }),
    hint ? el('p', { className: 'hint', id: `${id}-hint`, text: hint }) : null,
    input
  ]);
  wrapper.hidden = field.showWhen ? !field.showWhen(item) : false;
  return wrapper;
}

// Reads a form into a plain object using the field definitions. Throws a message on invalid input.
function readFields(form, fields) {
  const item = {};
  for (const field of fields) {
    const input = form.elements[field.name];
    if (field.type === 'money') item[field.name] = parseFieldValue(field, () => parseMoney(input.value));
    else if (field.type === 'rate') item[field.name] = parseFieldValue(field, () => parseRate(input.value));
    else item[field.name] = input.value.trim();
    if (field.required && !item[field.name]) throw new FieldError(field, `Please enter ${field.label.toLowerCase()}`);
  }
  for (const field of fields) {
    if (field.showWhen && !field.showWhen(item)) item[field.name] = field.type === 'money' || field.type === 'rate' ? null : '';
  }
  return item;
}

class FieldError extends Error {
  constructor(field, text) {
    super(text);
    this.field = field;
  }
}

function parseFieldValue(field, parse) {
  try {
    return parse();
  } catch (err) {
    throw new FieldError(field, `${field.label}: ${err.message}`);
  }
}

function reportError(form, err) {
  showMessage(message, err.message, 'error');
  if (err.field) form.elements[err.field.name]?.focus();
}

function updateConditionalFields(form, fields) {
  const snapshot = Object.fromEntries(fields.map((field) => [field.name, form.elements[field.name].value]));
  for (const field of fields) {
    if (field.showWhen) form.querySelector(`[data-field="${field.name}"]`).hidden = !field.showWhen(snapshot);
  }
}

function buildForm(fields, item, submitLabel, onSave, onCancel) {
  const form = el('form', { className: 'form item-form', novalidate: true }, fields.map((field) => buildField(field, item)));
  form.addEventListener('change', () => updateConditionalFields(form, fields));
  const buttons = el('div', { className: 'button-row' }, [el('button', { type: 'submit', className: 'button', text: submitLabel })]);
  if (onCancel) buttons.append(el('button', { type: 'button', className: 'button button-secondary', text: 'Cancel', onclick: onCancel }));
  form.append(buttons);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await onSave(readFields(form, fields));
    } catch (err) {
      reportError(form, err);
    }
  });
  return form;
}

function normalizeItem(sectionKey, item) {
  if (sectionKey === 'income' && item.basis === 'unsure') item.basis = 'unknown';
  if (sectionKey === 'needs') item.withinMonths = Number(item.withinMonths) || 1;
  return item;
}

// A repeatable list section: shows saved items and a form to add or edit one.
function renderListSection(section, container) {
  const items = profile[section.key];
  const list = el('ul', { className: 'item-list' });
  items.forEach((item, index) => {
    list.append(el('li', {}, [
      el('span', { text: section.summary(item, format) }),
      el('span', { className: 'item-actions' }, [
        el('button', { type: 'button', className: 'button-link', text: 'Edit', onclick: () => { editing = index; render(); } }),
        el('button', {
          type: 'button', className: 'button-link', text: 'Remove',
          onclick: async () => {
            items.splice(index, 1);
            await persist(`Removed the ${section.itemName}.`);
          }
        })
      ])
    ]));
  });
  container.append(items.length > 0 ? list : el('p', { className: 'hint', text: `No ${section.itemName}s added yet.` }));

  const editingItem = editing === null ? null : items[editing];
  const startItem = editingItem || {};
  const heading = editingItem ? `Edit ${section.itemName}` : `Add ${items.length > 0 ? 'another' : 'an'} ${section.itemName}`;
  container.append(el('h3', { text: heading }));
  container.append(buildForm(section.fields, startItem, editingItem ? 'Save Changes' : `Add ${section.itemName}`, async (values) => {
    const item = normalizeItem(section.key, { ...startItem, ...values, id: startItem.id || newId() });
    if (editingItem) items[editing] = item;
    else items.push(item);
    editing = null;
    await persist(`Saved the ${section.itemName}.`);
  }, editingItem ? () => { editing = null; render(); } : null));
}

function renderSavings(container) {
  const savings = profile.savings;
  const values = {
    emergency: savings.emergency.amount,
    emergencyCertainty: savings.emergency.certainty,
    committed: savings.committed.amount,
    general: savings.general.amount,
    access: savings.access
  };
  container.append(buildForm(savingsFields, values, 'Save Savings', async (read) => {
    if (read.committed !== null && read.emergency !== null && read.committed > read.emergency) {
      throw new Error('The amount already needed cannot be more than your emergency savings.');
    }
    profile.savings = {
      emergency: { amount: read.emergency, certainty: read.emergency === null ? 'unknown' : read.emergencyCertainty },
      committed: { amount: read.committed },
      general: { amount: read.general, certainty: read.general === null ? 'unknown' : 'exact' },
      access: read.access
    };
    await persist('Saved your savings.');
  }));
  container.append(el('h3', { text: 'Upcoming essential expenses' }));
  renderListSection(sections[4], container);
}

function renderPreferences(container) {
  container.append(buildForm(preferenceFields, profile.preferences, 'Save Preferences', async (read) => {
    profile.preferences = { ...profile.preferences, ...read };
    await persist('Saved your preferences.');
  }));
}

function renderReview(container) {
  const toConfirm = informationToConfirm(profile);
  const summaries = [
    ['Income', profile.income, sections[0]],
    ['Essential Expenses', profile.expenses, sections[1]],
    ['Important Bills & Commitments', profile.bills, sections[2]],
    ['Debts', profile.debts, sections[3]],
    ['Upcoming essential expenses', profile.needs, sections[4]]
  ];
  summaries.forEach(([title, items, section], index) => {
    container.append(el('h3', { text: title }));
    container.append(items.length === 0
      ? el('p', { className: 'hint', text: 'None added.' })
      : el('ul', {}, items.map((item) => el('li', { text: section.summary(item, format) }))));
    container.append(el('p', {}, [el('button', {
      type: 'button', className: 'button-link', text: `Change ${title}`,
      onclick: () => goTo(index === 4 ? 4 : index)
    })]));
  });
  container.append(el('h3', { text: 'Savings' }));
  container.append(el('ul', {}, [
    el('li', { text: `Emergency savings: ${formatMoney(profile.savings.emergency.amount)}` }),
    el('li', { text: `Already needed for something specific: ${formatMoney(profile.savings.committed.amount)}` }),
    el('li', { text: `Other savings: ${formatMoney(profile.savings.general.amount)}` })
  ]));
  container.append(el('h3', { text: 'Your goal' }));
  container.append(el('p', { text: optionLabel(preferenceFields[0], profile.preferences.goal) || 'Not chosen yet.' }));
  if (toConfirm.length > 0) {
    container.append(el('h3', { text: 'Information to Confirm' }));
    container.append(el('p', { text: 'You can continue now. Adding these later will make your assessment more complete:' }));
    container.append(el('ul', {}, toConfirm.map((item) => el('li', { text: item }))));
  }
  container.append(el('h3', { text: 'What happens next' }));
  container.append(el('p', { text: 'Your Financial Assessment shows your Current Focus, the numbers behind it, and one recommended starting point. Nothing becomes your plan until you accept it.' }));
}

async function persist(text) {
  await saveProfile(profile);
  render();
  showMessage(message, text, 'success');
}

function goTo(index) {
  current = index;
  editing = null;
  showMessage(message, '');
  render();
  document.getElementById('section-title').focus();
}

function render() {
  document.getElementById('profile-progress').textContent = `Section ${current + 1} of 7`;
  document.getElementById('section-title').textContent = titles[current];
  const tabs = clear(document.getElementById('section-tabs'));
  titles.forEach((title, index) => {
    tabs.append(el('li', {}, [el('button', {
      type: 'button', className: 'button-link', text: title,
      'aria-current': index === current ? 'step' : null, onclick: () => goTo(index)
    })]));
  });
  const container = clear(body);
  const intro = document.getElementById('section-intro');
  if (current <= 3) {
    intro.textContent = sections[current].intro;
    renderListSection(sections[current], container);
  } else if (current === 4) {
    intro.textContent = sections[4].intro;
    renderSavings(container);
  } else if (current === 5) {
    intro.textContent = 'Your goal and preferences help shape recommendations. They never override an urgent need.';
    renderPreferences(container);
  } else {
    intro.textContent = 'Check your information before preparing your Financial Assessment. This does not accept any plan.';
    renderReview(container);
  }
  document.getElementById('previous-section').hidden = current === 0;
  document.getElementById('next-section').textContent = current === 6 ? 'Prepare My Financial Assessment' : 'Continue';
}

document.getElementById('previous-section').addEventListener('click', () => goTo(Math.max(0, current - 1)));
document.getElementById('next-section').addEventListener('click', async () => {
  if (!profile.completedSections.includes(current)) {
    profile.completedSections.push(current);
    await saveProfile(profile);
  }
  if (current === 6) {
    location.assign('/plan');
    return;
  }
  goTo(current + 1);
});

async function start() {
  if (!(await requireVault())) return;
  profile = await loadProfile();
  const requested = Number(new URLSearchParams(location.search).get('section'));
  if (requested >= 1 && requested <= 7) current = requested - 1;
  render();
}

start().catch((err) => showMessage(message, err.message, 'error'));
