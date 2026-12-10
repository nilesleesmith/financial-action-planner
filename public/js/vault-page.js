import { accountId, showMessage } from './page.js';
import { vaultExists, isUnlocked, createVault, unlock, recoverWithSecret } from './vault.js';

const message = document.getElementById('vault-message');
const sections = ['create-section', 'secret-section', 'unlock-section'].map((id) => document.getElementById(id));
const requested = new URLSearchParams(location.search).get('next') || '';
const nextPath = /^\/[a-z0-9\-/?=&]*$/i.test(requested) && !requested.startsWith('//') ? requested : '/dashboard';
let recoverySecret = '';

function show(id) {
  for (const section of sections) section.hidden = section.id !== id;
}

async function busy(form, work) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  showMessage(message, 'Working. This can take a few seconds.', 'info');
  try {
    await work();
  } catch (err) {
    showMessage(message, err.message, 'error');
  } finally {
    button.disabled = false;
  }
}

function checkPassphrase(passphrase, confirm) {
  if (passphrase.length < 12) throw new Error('Choose a passphrase of at least 12 characters.');
  if (confirm !== undefined && passphrase !== confirm) throw new Error('The passphrases do not match.');
}

document.getElementById('create-form').addEventListener('submit', (event) => {
  event.preventDefault();
  busy(event.target, async () => {
    const passphrase = document.getElementById('create-passphrase').value;
    checkPassphrase(passphrase, document.getElementById('create-confirm').value);
    recoverySecret = await createVault(accountId, passphrase);
    document.getElementById('secret-text').textContent = recoverySecret;
    showMessage(message, '');
    show('secret-section');
    document.getElementById('secret-text').focus?.();
  });
});

document.getElementById('secret-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const typed = document.getElementById('secret-check').value.trim().toUpperCase();
  const lastGroup = recoverySecret.split('-').pop();
  if (typed !== lastGroup) {
    showMessage(message, 'That does not match the last group of your recovery secret. Please check what you wrote down.', 'error');
    return;
  }
  if (!document.getElementById('secret-saved').checked) {
    showMessage(message, 'Please confirm that you have stored your recovery secret.', 'error');
    return;
  }
  recoverySecret = '';
  location.assign(nextPath);
});

document.getElementById('unlock-form').addEventListener('submit', (event) => {
  event.preventDefault();
  busy(event.target, async () => {
    await unlock(accountId, document.getElementById('unlock-passphrase').value);
    location.assign(nextPath);
  });
});

document.getElementById('recover-form').addEventListener('submit', (event) => {
  event.preventDefault();
  busy(event.target, async () => {
    const passphrase = document.getElementById('recover-passphrase').value;
    checkPassphrase(passphrase);
    await recoverWithSecret(accountId, document.getElementById('recover-secret').value, passphrase);
    location.assign(nextPath);
  });
});

async function start() {
  if (!(await vaultExists(accountId))) return show('create-section');
  if (await isUnlocked(accountId)) return location.assign(nextPath);
  show('unlock-section');
}

start().catch((err) => showMessage(message, err.message, 'error'));
