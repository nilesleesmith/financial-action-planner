import { el, clear, showMessage, api } from './page.js';
import { formatDate } from './format.js';

const message = document.getElementById('actions-message');
const list = document.getElementById('action-list');
const statusLabels = { active: 'Active', completed: 'Completed', deferred: 'Deferred' };
const categoryLabels = { essential: 'Essential needs', debt: 'Debt', savings: 'Savings', information: 'Gathering information', planning: 'Planning' };
let items = [];
let filter = 'active';

function dueText(item) {
  return item.dueDate ? `Due ${formatDate(`${item.dueDate}T12:00:00`)}` : 'No due date';
}

function progressForm(item) {
  const statusId = `status-${item.id}`;
  const noteId = `note-${item.id}`;
  const form = el('form', { className: 'form inline-update', novalidate: true }, [
    el('div', { className: 'field' }, [
      el('label', { for: statusId, text: 'Status' }),
      el('select', { id: statusId, name: 'status' }, Object.entries(statusLabels).map(([value, label]) =>
        el('option', { value, selected: item.status === value, text: label })))
    ]),
    el('div', { className: 'field' }, [
      el('label', { for: noteId, text: 'Progress note (optional)' }),
      el('input', { id: noteId, name: 'note', type: 'text', maxlength: '500' })
    ]),
    el('button', { type: 'submit', className: 'button', text: 'Update Progress' })
  ]);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    await save(() => api(`/api/actions/${item.id}/progress`, {
      method: 'POST', body: { status: form.elements.status.value, note: form.elements.note.value }
    }), 'Progress saved.');
  });
  return form;
}

function editForm(item) {
  const form = el('form', { className: 'form', novalidate: true }, [
    el('div', { className: 'field' }, [
      el('label', { for: `title-${item.id}`, text: 'Title' }),
      el('input', { id: `title-${item.id}`, name: 'title', type: 'text', maxlength: '140', value: item.title })
    ]),
    el('div', { className: 'field' }, [
      el('label', { for: `due-${item.id}`, text: 'Due date' }),
      el('input', { id: `due-${item.id}`, name: 'dueDate', type: 'date', value: item.dueDate || '' })
    ]),
    el('div', { className: 'field' }, [
      el('label', { for: `notes-${item.id}`, text: 'Notes' }),
      el('textarea', { id: `notes-${item.id}`, name: 'notes', maxlength: '1000', rows: '3', text: item.notes })
    ]),
    el('button', { type: 'submit', className: 'button', text: 'Save Changes' })
  ]);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    await save(() => api(`/api/actions/${item.id}`, {
      method: 'PATCH',
      body: { title: form.elements.title.value, dueDate: form.elements.dueDate.value, notes: form.elements.notes.value }
    }), 'Changes saved.');
  });
  return form;
}

function renderItem(item) {
  const history = item.progress.length > 0
    ? el('ol', { className: 'history' }, [...item.progress].reverse().map((entry) =>
      el('li', { text: `${formatDate(entry.at)}: ${statusLabels[entry.status]}${entry.note ? `. ${entry.note}` : ''}` })))
    : el('p', { className: 'hint', text: 'No progress recorded yet.' });
  return el('li', { className: 'action-item' }, [
    el('h3', { text: item.title }),
    el('p', { className: 'item-meta', text: `${statusLabels[item.status]} · ${categoryLabels[item.category]} · ${dueText(item)}` }),
    item.notes ? el('p', { text: item.notes }) : null,
    progressForm(item),
    el('details', { className: 'disclosure' }, [el('summary', { text: 'Progress history' }), history]),
    el('details', { className: 'disclosure' }, [el('summary', { text: 'Edit' }), editForm(item)]),
    el('button', {
      type: 'button', className: 'button-link button-danger', text: 'Delete',
      onclick: async () => {
        if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
        await save(() => api(`/api/actions/${item.id}`, { method: 'DELETE' }), 'Action Item deleted.');
      }
    })
  ]);
}

function render() {
  clear(list);
  const shown = items.filter((item) => filter === 'all' || item.status === filter);
  if (shown.length === 0) {
    list.append(el('li', { className: 'hint', text: filter === 'all' ? 'You have no Action Items yet.' : `No ${statusLabels[filter].toLowerCase()} Action Items.` }));
    return;
  }
  list.append(...shown.map(renderItem));
}

async function load() {
  const data = await api('/api/actions');
  items = data.items;
  render();
}

async function save(request, successText) {
  try {
    await request();
    await load();
    showMessage(message, successText, 'success');
    return true;
  } catch (err) {
    showMessage(message, err.message, 'error');
    return false;
  }
}

document.querySelector('.filter-row').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-filter]');
  if (!button) return;
  filter = button.dataset.filter;
  for (const other of document.querySelectorAll('.filter-row button')) other.setAttribute('aria-pressed', String(other === button));
  render();
});

document.getElementById('add-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  if (!form.elements.title.value.trim()) {
    showMessage(message, 'Please describe the Action Item.', 'error');
    form.elements.title.focus();
    return;
  }
  const saved = await save(() => api('/api/actions', {
    method: 'POST',
    body: {
      title: form.elements.title.value,
      category: form.elements.category.value,
      dueDate: form.elements.dueDate.value,
      notes: form.elements.notes.value
    }
  }), 'Action Item added.');
  if (saved) form.reset();
});

load().catch((err) => showMessage(message, err.message, 'error'));
