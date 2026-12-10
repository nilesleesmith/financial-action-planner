// Protected local storage for sensitive financial information.
//
// Design: a random AES-256-GCM vault key encrypts every record. The vault key is stored only in
// wrapped form, twice: once with a key derived from the user's passphrase (PBKDF2-HMAC-SHA-256,
// 600,000 iterations) and once with a key derived from a 256-bit recovery secret (HKDF-SHA-256).
// Neither the passphrase nor the recovery secret is stored or sent to the server.
//
// While unlocked, a non-extractable copy of the vault key is kept in IndexedDB so that it survives
// page navigation without ever being readable as raw bytes. It is removed on lock or after inactivity.

const PBKDF2_ITERATIONS = 600000;
const INACTIVITY_LIMIT_MS = 15 * 60 * 1000;
const VAULT_WRAP_INFO = 'financial-action-planner/v1/vault-wrap';
const BACKUP_WRAP_INFO = 'financial-action-planner/v1/backup-wrap';
const BACKUP_FORMAT = 'financial-action-planner-backup';
const BACKUP_VERSION = 1;
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export class VaultError extends Error {}

function databaseName(accountId) {
  return `financial-action-planner-${accountId}`;
}

function openDatabase(accountId) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName(accountId), 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore('meta');
      db.createObjectStore('records');
      db.createObjectStore('session');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new VaultError('This browser could not open protected storage.'));
  });
}

async function withStore(accountId, storeName, mode, work) {
  const db = await openDatabase(accountId);
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      const request = work(transaction.objectStore(storeName));
      let result;
      if (request) request.onsuccess = () => { result = request.result; };
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(new VaultError('Protected storage could not be updated.'));
      transaction.onabort = () => reject(new VaultError('Protected storage could not be updated.'));
    });
  } finally {
    db.close();
  }
}

const getValue = (accountId, store, key) => withStore(accountId, store, 'readonly', (s) => s.get(key));
const putValue = (accountId, store, key, value) => withStore(accountId, store, 'readwrite', (s) => s.put(value, key));
const deleteValue = (accountId, store, key) => withStore(accountId, store, 'readwrite', (s) => s.delete(key));
const listKeys = (accountId, store) => withStore(accountId, store, 'readonly', (s) => s.getAllKeys());

function randomBytes(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}

function toBase64(bytes) {
  let binary = '';
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(text) {
  const binary = atob(text);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

// Recovery secrets are shown in Crockford Base32, in groups of four, so they can be written down.
export function encodeRecoverySecret(bytes) {
  let bits = '';
  for (const byte of bytes) bits += byte.toString(2).padStart(8, '0');
  while (bits.length % 5 !== 0) bits += '0';
  let text = '';
  for (let i = 0; i < bits.length; i += 5) text += CROCKFORD[parseInt(bits.slice(i, i + 5), 2)];
  return text.match(/.{1,4}/g).join('-');
}

export function decodeRecoverySecret(text) {
  const cleaned = String(text).toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (cleaned.length !== 52 || /[^0-9A-HJKMNP-TV-Z]/.test(cleaned)) {
    throw new VaultError('The recovery secret should have 52 letters and numbers. Please check it and try again.');
  }
  let bits = '';
  for (const char of cleaned) bits += CROCKFORD.indexOf(char).toString(2).padStart(5, '0');
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  return bytes;
}

async function passphraseKey(passphrase, salt) {
  const base = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    base, { name: 'AES-KW', length: 256 }, false, ['wrapKey', 'unwrapKey']
  );
}

async function recoveryKey(secretBytes, salt, info, usages) {
  const base = await crypto.subtle.importKey('raw', secretBytes, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt, info: encoder.encode(info) },
    base, { name: 'AES-KW', length: 256 }, false, usages
  );
}

function unwrapVaultKey(wrapped, wrappingKey, extractable) {
  return crypto.subtle.unwrapKey('raw', wrapped, wrappingKey, 'AES-KW', 'AES-GCM', extractable, ['encrypt', 'decrypt']);
}

async function startSession(accountId, wrapped, wrappingKey) {
  const key = await unwrapVaultKey(wrapped, wrappingKey, false);
  await putValue(accountId, 'session', 'active', { key, lastActive: Date.now() });
}

export async function vaultExists(accountId) {
  return Boolean(await getValue(accountId, 'meta', 'vault'));
}

// Creates a new vault. Returns the recovery secret text, which the user must record.
// When restoring, the existing recovery secret is reused so older backups remain usable.
export async function createVault(accountId, passphrase, existingSecret = null) {
  if (await vaultExists(accountId)) throw new VaultError('Protected storage already exists for this account.');
  const secretBytes = existingSecret || randomBytes(32);
  const vaultKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const passSalt = randomBytes(16);
  const recoverySalt = randomBytes(16);
  const backupSalt = randomBytes(16);
  const passWrap = await passphraseKey(passphrase, passSalt);
  const recoveryWrap = await recoveryKey(secretBytes, recoverySalt, VAULT_WRAP_INFO, ['wrapKey', 'unwrapKey']);
  // Can wrap new backup keys but cannot unwrap them, so stored backups still need the recovery secret.
  const backupWrapKey = await recoveryKey(secretBytes, backupSalt, BACKUP_WRAP_INFO, ['wrapKey']);

  const meta = {
    version: 1,
    vaultId: toBase64(randomBytes(12)),
    createdAt: new Date().toISOString(),
    passSalt,
    passWrapped: await crypto.subtle.wrapKey('raw', vaultKey, passWrap, 'AES-KW'),
    recoverySalt,
    recoveryWrapped: await crypto.subtle.wrapKey('raw', vaultKey, recoveryWrap, 'AES-KW'),
    backupSalt,
    backupWrapKey
  };
  await putValue(accountId, 'meta', 'vault', meta);
  await startSession(accountId, meta.passWrapped, passWrap);
  return encodeRecoverySecret(secretBytes);
}

async function readMeta(accountId) {
  const meta = await getValue(accountId, 'meta', 'vault');
  if (!meta) throw new VaultError('No protected storage exists for this account on this device.');
  return meta;
}

export async function unlock(accountId, passphrase) {
  const meta = await readMeta(accountId);
  try {
    await startSession(accountId, meta.passWrapped, await passphraseKey(passphrase, meta.passSalt));
  } catch (err) {
    if (err instanceof VaultError) throw err;
    throw new VaultError('That passphrase did not unlock your information. Please try again.');
  }
}

// Unlocks with the recovery secret and sets a new passphrase.
export async function recoverWithSecret(accountId, secretText, newPassphrase) {
  const meta = await readMeta(accountId);
  const secretBytes = decodeRecoverySecret(secretText);
  let vaultKey;
  try {
    const recoveryWrap = await recoveryKey(secretBytes, meta.recoverySalt, VAULT_WRAP_INFO, ['unwrapKey']);
    vaultKey = await unwrapVaultKey(meta.recoveryWrapped, recoveryWrap, true);
  } catch {
    throw new VaultError('That recovery secret did not unlock your information. Please check it and try again.');
  }
  await replacePassphraseWrap(accountId, meta, vaultKey, newPassphrase);
}

export async function changePassphrase(accountId, currentPassphrase, newPassphrase) {
  const meta = await readMeta(accountId);
  let vaultKey;
  try {
    vaultKey = await unwrapVaultKey(meta.passWrapped, await passphraseKey(currentPassphrase, meta.passSalt), true);
  } catch {
    throw new VaultError('The current passphrase is not correct.');
  }
  await replacePassphraseWrap(accountId, meta, vaultKey, newPassphrase);
}

async function replacePassphraseWrap(accountId, meta, vaultKey, newPassphrase) {
  const passSalt = randomBytes(16);
  const passWrap = await passphraseKey(newPassphrase, passSalt);
  const updated = { ...meta, passSalt, passWrapped: await crypto.subtle.wrapKey('raw', vaultKey, passWrap, 'AES-KW') };
  await putValue(accountId, 'meta', 'vault', updated);
  await startSession(accountId, updated.passWrapped, passWrap);
}

export async function lock(accountId) {
  await deleteValue(accountId, 'session', 'active');
}

// Returns the unlocked key, or null when locked or inactive for too long.
async function sessionKey(accountId) {
  const session = await getValue(accountId, 'session', 'active');
  if (!session) return null;
  if (Date.now() - session.lastActive > INACTIVITY_LIMIT_MS) {
    await lock(accountId);
    return null;
  }
  await putValue(accountId, 'session', 'active', { key: session.key, lastActive: Date.now() });
  return session.key;
}

export async function isUnlocked(accountId) {
  return Boolean(await sessionKey(accountId));
}

async function requireKey(accountId) {
  const key = await sessionKey(accountId);
  if (!key) throw new VaultError('Your protected information is locked. Please unlock it to continue.');
  return key;
}

export async function readRecord(accountId, name) {
  const key = await requireKey(accountId);
  const meta = await readMeta(accountId);
  const stored = await getValue(accountId, 'records', name);
  if (!stored) return null;
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: stored.iv, additionalData: encoder.encode(`${meta.vaultId}|${name}`) }, key, stored.data
    );
    return JSON.parse(decoder.decode(plain));
  } catch {
    throw new VaultError('Some protected information could not be read. It may be damaged.');
  }
}

export async function writeRecord(accountId, name, value) {
  const key = await requireKey(accountId);
  const meta = await readMeta(accountId);
  const iv = randomBytes(12);
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(`${meta.vaultId}|${name}`) },
    key, encoder.encode(JSON.stringify(value))
  );
  await putValue(accountId, 'records', name, { iv, data });
}

export async function deleteVault(accountId) {
  await new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(databaseName(accountId));
    request.onsuccess = () => resolve();
    request.onerror = () => reject(new VaultError('Protected storage could not be deleted.'));
    request.onblocked = () => reject(new VaultError('Close other Financial Action Planner tabs, then try again.'));
  });
}

// Creates an encrypted backup with a new key, wrapped so that only the recovery secret can open it.
export async function exportBackup(accountId, actionItems, complete) {
  await requireKey(accountId);
  const meta = await readMeta(accountId);
  const records = {};
  for (const name of await listKeys(accountId, 'records')) records[name] = await readRecord(accountId, name);

  const header = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    complete,
    backupSalt: toBase64(meta.backupSalt)
  };
  const backupKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = randomBytes(12);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(JSON.stringify(header)) },
    backupKey, encoder.encode(JSON.stringify({ records, actionItems }))
  );
  return {
    header,
    wrappedKey: toBase64(await crypto.subtle.wrapKey('raw', backupKey, meta.backupWrapKey, 'AES-KW')),
    iv: toBase64(iv),
    ciphertext: toBase64(ciphertext)
  };
}

function parseBackup(text) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new VaultError('This file is not a Financial Action Planner backup.');
  }
  const header = backup?.header;
  if (header?.format !== BACKUP_FORMAT) throw new VaultError('This file is not a Financial Action Planner backup.');
  if (header.version !== BACKUP_VERSION) throw new VaultError('This backup was made by a version that is not supported.');
  for (const field of ['wrappedKey', 'iv', 'ciphertext']) {
    if (typeof backup[field] !== 'string') throw new VaultError('This backup file is incomplete or damaged.');
  }
  if (typeof header.backupSalt !== 'string' || typeof header.createdAt !== 'string') {
    throw new VaultError('This backup file is incomplete or damaged.');
  }
  return backup;
}

// Decrypts and validates a backup without changing anything. Returns its contents for preview.
export async function openBackup(text, secretText) {
  const backup = parseBackup(text);
  const secretBytes = decodeRecoverySecret(secretText);
  let payload;
  try {
    const unwrapping = await recoveryKey(secretBytes, fromBase64(backup.header.backupSalt), BACKUP_WRAP_INFO, ['unwrapKey']);
    const backupKey = await crypto.subtle.unwrapKey(
      'raw', fromBase64(backup.wrappedKey), unwrapping, 'AES-KW', 'AES-GCM', false, ['decrypt']
    );
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(backup.iv), additionalData: encoder.encode(JSON.stringify(backup.header)) },
      backupKey, fromBase64(backup.ciphertext)
    );
    payload = JSON.parse(decoder.decode(plain));
  } catch {
    throw new VaultError('The recovery secret does not match this backup, or the file has been changed.');
  }
  if (!payload || typeof payload.records !== 'object' || !Array.isArray(payload.actionItems)) {
    throw new VaultError('This backup file is incomplete or damaged.');
  }
  return { header: backup.header, records: payload.records, actionItems: payload.actionItems, secretBytes };
}

// Restores an opened backup into a new, empty vault protected by a new passphrase.
export async function restoreVault(accountId, opened, newPassphrase) {
  await createVault(accountId, newPassphrase, opened.secretBytes);
  for (const [name, value] of Object.entries(opened.records)) await writeRecord(accountId, name, value);
}
