import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Loads .env from the project folder. Values already set in the environment take precedence.
try {
  process.loadEnvFile(path.join(rootDir, '.env'));
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Add it to the .env file in the project folder.`);
  return value;
}

function flag(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  return value.toLowerCase() === 'true';
}

const port = Number(process.env.FAP_PORT || 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('FAP_PORT must be a port number.');

const sessionSecret = required('SESSION_SECRET');
if (sessionSecret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters.');

export const config = Object.freeze({
  mongoUri: required('MONGODB_URI'),
  databaseName: process.env.MONGODB_DB_NAME || 'financial_action_planner',
  sessionSecret,
  host: process.env.FAP_HOST || '127.0.0.1',
  port,
  secureCookies: flag('FAP_SECURE_COOKIES', false),
  trustProxy: flag('FAP_TRUST_PROXY', false)
});
