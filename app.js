import path from 'node:path';
import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import { config, rootDir } from './config/index.js';
import { securityHeaders, csrfProtection } from './middleware/security.js';
import { loadUser } from './middleware/auth.js';
import { notFound, errorHandler } from './middleware/errors.js';
import pageRoutes from './routes/pageRoutes.js';
import accountRoutes from './routes/accountRoutes.js';
import actionItemRoutes from './routes/actionItemRoutes.js';

export function createApp(mongoClient) {
  const app = express();

  app.set('view engine', 'ejs');
  app.set('views', path.join(rootDir, 'views'));
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);

  app.use(securityHeaders(config.secureCookies));
  app.use(express.static(path.join(rootDir, 'public'), { index: false, maxAge: '1h' }));
  app.use(express.urlencoded({ extended: false, limit: '20kb' }));
  app.use(express.json({ limit: '2mb' }));

  // Session cookie: HttpOnly and SameSite=Strict; Secure when served over HTTPS. Sessions last 8 hours.
  app.use(session({
    name: 'fap.sid',
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ client: mongoClient, dbName: config.databaseName, collectionName: 'sessions', ttl: 8 * 60 * 60 }),
    cookie: { httpOnly: true, sameSite: 'strict', secure: config.secureCookies, maxAge: 8 * 60 * 60 * 1000 }
  }));

  app.use(loadUser);
  app.use(csrfProtection);

  app.use('/', pageRoutes);
  app.use('/account', accountRoutes);
  app.use('/api/actions', actionItemRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
