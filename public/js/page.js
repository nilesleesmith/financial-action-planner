// Shared browser helpers: DOM building, server requests, and vault access for the signed-in account.

import { isUnlocked, vaultExists, lock, readRecord, writeRecord } from './vault.js';

export const accountId = document.body.dataset.account || '';
const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content || '';

// Creates an element. Text is always inserted as text, never as markup.
export function el(tag, attributes = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === false || value === null || value === undefined) continue;
    if (name === 'text') node.textContent = value;
    else if (name === 'className') node.className = value;
    else if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value === true ? '' : value);
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function clear(node) {
  node.replaceChildren();
  return node;
}

export function showMessage(container, text, kind = 'info') {
  clear(container);
  if (!text) return;
  const notice = el('div', { className: `notice notice-${kind}`, role: kind === 'error' ? 'alert' : 'status', tabindex: '-1', text });
  container.append(notice);
  if (kind === 'error') notice.focus();
}

export async function api(path, options = {}) {
  const response = await fetch(path, {
    method: options.method || 'GET',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
    body: options.body ? JSON.stringify(options.body) : undefined,
    credentials: 'same-origin'
  });
  if (response.status === 204) return null;
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    const message = data?.error || 'The server could not complete the request. Please try again.';
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function postForm(path, fields) {
  const body = new URLSearchParams({ ...fields, _csrf: csrfToken });
  const response = await fetch(path, { method: 'POST', body, credentials: 'same-origin' });
  return response;
}

// Sends the user to unlock (or create) protected storage when it is not available.
export async function requireVault() {
  const next = encodeURIComponent(location.pathname + location.search);
  if (!(await vaultExists(accountId))) {
    location.assign(`/vault?next=${next}`);
    return false;
  }
  if (!(await isUnlocked(accountId))) {
    location.assign(`/vault?next=${next}`);
    return false;
  }
  return true;
}

export const loadRecord = (name) => readRecord(accountId, name);
export const saveRecord = (name, value) => writeRecord(accountId, name, value);

async function showVaultStatus() {
  const status = document.getElementById('vault-status');
  if (!status || !accountId) return;
  const exists = await vaultExists(accountId);
  const unlocked = exists && (await isUnlocked(accountId));
  status.textContent = unlocked ? 'Financial information: unlocked' : 'Financial information: locked';
  const button = document.getElementById('lock-button');
  if (button) {
    button.hidden = !unlocked;
    button.addEventListener('click', async () => {
      await lock(accountId);
      location.assign('/vault');
    });
  }
}

showVaultStatus();

export function newId() {
  return crypto.randomUUID();
}

export function readChoice(form, name) {
  const checked = form.querySelector(`input[name="${name}"]:checked`);
  return checked ? checked.value : '';
}
