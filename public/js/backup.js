import { el, clear, showMessage, accountId, api } from './page.js';
import { vaultExists, isUnlocked, exportBackup, openBackup, restoreVault, readRecord } from './vault.js';
import { formatDate } from './format.js';

const message = document.getElementById('backup-message');
const openForm = document.getElementById('open-form');
const restoreForm = document.getElementById('restore-form');
let opened = null;

function download(backup) {
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = el('a', { href: url, download: `financial-action-planner-backup-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

document.getElementById('export-button').addEventListener('click', async (event) => {
  const button = event.target;
  if (!(await vaultExists(accountId)) || !(await isUnlocked(accountId))) {
    location.assign('/vault?next=/backup');
    return;
  }
  button.disabled = true;
  try {
    let actionItems = [];
    let complete = true;
    try {
      actionItems = (await api('/api/actions')).items;
    } catch {
      complete = false;
    }
    download(await exportBackup(accountId, actionItems, complete));
    showMessage(message, complete
      ? 'Your backup has been downloaded. Store it somewhere safe, away from this device.'
      : 'Your backup has been downloaded, but it is incomplete: your Action Items could not be loaded from the server. Try again later for a complete backup.',
    complete ? 'success' : 'error');
  } catch (err) {
    showMessage(message, err.message, 'error');
  } finally {
    button.disabled = false;
  }
});

function readFile(file) {
  if (file.size > 5 * 1024 * 1024) throw new Error('This file is too large to be a Financial Action Planner backup.');
  return file.text();
}

openForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const file = document.getElementById('backup-file').files[0];
  if (!file) {
    showMessage(message, 'Please choose a backup file.', 'error');
    return;
  }
  try {
    opened = await openBackup(await readFile(file), document.getElementById('backup-secret').value);
    const details = clear(document.getElementById('backup-details'));
    details.append(
      el('li', { text: `Created ${formatDate(opened.header.createdAt)}` }),
      el('li', { text: opened.header.complete ? 'This backup is complete.' : 'This backup is incomplete: it does not include Action Items.' }),
      el('li', { text: `${Object.keys(opened.records).length} protected records and ${opened.actionItems.length} Action Items` })
    );
    openForm.hidden = true;
    restoreForm.hidden = false;
    showMessage(message, 'The backup was opened and checked. Nothing has been changed yet.', 'success');
  } catch (err) {
    showMessage(message, err.message, 'error');
  }
});

document.getElementById('cancel-restore').addEventListener('click', () => {
  opened = null;
  restoreForm.hidden = true;
  openForm.hidden = false;
  showMessage(message, 'Restore canceled. Nothing was changed.', 'info');
});

restoreForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const passphrase = document.getElementById('restore-passphrase').value;
  if (passphrase.length < 12) return showMessage(message, 'Choose a passphrase of at least 12 characters.', 'error');
  if (passphrase !== document.getElementById('restore-confirm').value) return showMessage(message, 'The passphrases do not match.', 'error');
  const button = restoreForm.querySelector('button[type="submit"]');
  button.disabled = true;
  showMessage(message, 'Restoring. This can take a few seconds.', 'info');
  try {
    const existing = await api('/api/actions');
    if (existing.items.length > 0 && opened.actionItems.length > 0) {
      throw new Error('This account already has Action Items. Restore into an empty account so nothing is overwritten.');
    }
    await restoreVault(accountId, opened, passphrase);
    if (opened.actionItems.length > 0) await api('/api/actions/import', { method: 'POST', body: { items: opened.actionItems } });
    const verified = await Promise.all(Object.keys(opened.records).map((name) => readRecord(accountId, name)));
    if (verified.some((record) => record === null)) throw new Error('The restored information could not be verified. Please try again.');
    opened = null;
    restoreForm.hidden = true;
    showMessage(message, 'Your backup has been restored and checked. Review your Financial Profile, since your situation may have changed since the backup was made.', 'success');
    message.append(el('p', {}, [el('a', { className: 'button', href: '/profile?section=7', text: 'Review My Financial Profile' })]));
  } catch (err) {
    showMessage(message, err.message, 'error');
    button.disabled = false;
  }
});

async function start() {
  const exists = await vaultExists(accountId);
  document.getElementById('restore-unavailable').hidden = !exists;
  openForm.hidden = exists;
}

start().catch((err) => showMessage(message, err.message, 'error'));
