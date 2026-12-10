import { findUser } from '../services/accountService.js';

export async function loadUser(req, res, next) {
  res.locals.user = null;
  if (req.session.userId) {
    const user = await findUser(req.session.userId);
    if (user) {
      req.user = user;
      res.locals.user = { id: user._id.toString(), username: user.username };
    } else {
      delete req.session.userId;
    }
  }
  next();
}

export function requireAccount(req, res, next) {
  if (req.user) return next();
  if (req.originalUrl.startsWith('/api/')) return res.status(401).json({ error: 'Please sign in again to continue.' });
  res.redirect(`/sign-in?next=${encodeURIComponent(req.originalUrl)}`);
}

export function safeNextPath(value) {
  const text = String(value || '');
  return /^\/[a-z0-9\-/?=&]*$/i.test(text) && !text.startsWith('//') ? text : '/dashboard';
}
