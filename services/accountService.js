import { ObjectId } from 'mongodb';
import { collection } from '../persistence/database.js';
import { hashPassword, verifyPassword } from './passwords.js';

const usernamePattern = /^[a-z0-9_-]{3,32}$/;

export class AccountError extends Error {}

export function normalizeUsername(value) {
  return String(value || '').trim().toLowerCase();
}

export async function createAccount(username, password, confirm) {
  if (!usernamePattern.test(username)) {
    throw new AccountError('Choose a username of 3 to 32 characters using letters, numbers, hyphens, or underscores.');
  }
  if (password.length < 12 || password.length > 128) throw new AccountError('Choose a password of at least 12 characters.');
  if (password !== confirm) throw new AccountError('The passwords do not match.');

  const users = collection('users');
  if (await users.findOne({ username })) throw new AccountError('That username is not available. Please choose another.');
  try {
    const result = await users.insertOne({ username, passwordHash: await hashPassword(password), createdAt: new Date() });
    return result.insertedId;
  } catch (err) {
    if (err.code === 11000) throw new AccountError('That username is not available. Please choose another.');
    throw err;
  }
}

// Returns the user when the credentials are correct, otherwise null.
export async function authenticate(username, password) {
  const user = await collection('users').findOne({ username });
  if (!user) return null;
  return (await verifyPassword(password, user.passwordHash)) ? user : null;
}

export async function findUser(userId) {
  if (!ObjectId.isValid(userId)) return null;
  return collection('users').findOne({ _id: new ObjectId(userId) }, { projection: { username: 1 } });
}

export async function deleteAccount(userId, password) {
  const user = await collection('users').findOne({ _id: userId });
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw new AccountError('The password is not correct.');
  await collection('actionItems').deleteMany({ userId: user._id });
  await collection('users').deleteOne({ _id: user._id });
}
