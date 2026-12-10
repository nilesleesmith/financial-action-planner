export function notFound(req, res) {
  if (req.originalUrl.startsWith('/api/')) return res.status(404).json({ error: 'Not found.' });
  res.status(404).render('error', { title: 'Page not found', message: 'The page you requested does not exist.' });
}

export function errorHandler(err, req, res, next) {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err.stack || err);
  if (res.headersSent) return next(err);
  const message = status >= 500 ? 'Something went wrong on our side. Please try again.' : err.message;
  if (req.originalUrl.startsWith('/api/') || req.is('application/json')) return res.status(status).json({ error: message });
  res.status(status).render('error', { title: 'Something went wrong', message });
}
