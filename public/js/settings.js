import { showMessage, accountId, api } from './page.js';
import { changePassphrase, deleteVault, vaultExists } from './vault.js';

const message = document.getElementById('settings-message');

document.getElementById('passphrase-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const next = document.getElementById('new-passphrase').value;
  if (next.length < 12) return showMessage(message, 'Choose a passphrase of at least 12 characters.', 'error');
  if (next !== document.getElementById('confirm-passphrase').value) return showMessage(message, 'The new passphrases do not match.', 'error');
  try {
    await changePassphrase(accountId, document.getElementById('current-passphrase').value, next);
    form.reset();
    showMessage(message, 'Your passphrase has been changed. Your recovery secret and existing backups still work.', 'success');
  } catch (err) {
    showMessage(message, err.message, 'error');
  }
});

document.getElementById('delete-local-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (document.getElementById('delete-local-confirm').value.trim() !== 'DELETE') {
    return showMessage(message, 'Type DELETE to confirm.', 'error');
  }
  try {
    if (await vaultExists(accountId)) await deleteVault(accountId);
    event.target.reset();
    showMessage(message, 'Your financial information has been deleted from this device.', 'success');
  } catch (err) {
    showMessage(message, err.message, 'error');
  }
});

document.getElementById('delete-account-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!confirm('Delete your account permanently? This cannot be undone.')) return;
  try {
    await api('/account/delete', { method: 'POST', body: { password: document.getElementById('delete-account-password').value } });
    if (await vaultExists(accountId)) await deleteVault(accountId);
    location.assign('/');
  } catch (err) {
    showMessage(message, err.message, 'error');
  }
});
