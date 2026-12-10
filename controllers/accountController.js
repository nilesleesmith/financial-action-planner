import {
  AccountError, authenticate, createAccount, deleteAccount, normalizeUsername
} from '../services/accountService.js';
import { createAttemptLimiter } from '../services/attemptLimiter.js';
import { safeNextPath } from '../middleware/auth.js';

const signInLimiter = createAttemptLimiter({ limit: 10, windowMs: 15 * 60 * 1000 });

function startSession(req, userId) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.userId = userId.toString();
      resolve();
    });
  });
}

export function showRegister(req, res) {
  if (req.user) return res.redirect('/dashboard');
  res.render('register', { title: 'Create Your Account', error: null, username: '' });
}

export function showSignIn(req, res) {
  if (req.user) return res.redirect('/dashboard');
  res.render('sign-in', { title: 'Sign In', error: null, username: '', next: safeNextPath(req.query.next) });
}

export async function register(req, res) {
  const username = normalizeUsername(req.body.username);
  try {
    const userId = await createAccount(username, String(req.body.password || ''), String(req.body.confirm || ''));
    await startSession(req, userId);
    res.redirect('/vault?next=/assessment');
  } catch (err) {
    if (!(err instanceof AccountError)) throw err;
    res.status(400).render('register', { title: 'Create Your Account', error: err.message, username });
  }
}

export async function signIn(req, res) {
  const username = normalizeUsername(req.body.username);
  const next = safeNextPath(req.body.next);
  const limiterKey = `${req.ip}|${username}`;
  const render = (status, error) => res.status(status).render('sign-in', { title: 'Sign In', error, username, next });

  if (signInLimiter.isBlocked(limiterKey)) return render(429, 'Too many sign-in attempts. Please wait 15 minutes and try again.');
  const user = await authenticate(username, String(req.body.password || ''));
  if (!user) {
    signInLimiter.recordFailure(limiterKey);
    return render(401, 'The username or password is not correct.');
  }
  signInLimiter.reset(limiterKey);
  await startSession(req, user._id);
  res.redirect(`/vault?next=${encodeURIComponent(next)}`);
}

export function signOut(req, res, next) {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('fap.sid');
    res.redirect('/');
  });
}

// Deletes the account and its server records. Local protected information is removed in the browser.
export async function remove(req, res, next) {
  try {
    await deleteAccount(req.user._id, String(req.body.password || ''));
  } catch (err) {
    if (err instanceof AccountError) return res.status(400).json({ error: err.message });
    throw err;
  }
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('fap.sid');
    res.json({ deleted: true });
  });
}
