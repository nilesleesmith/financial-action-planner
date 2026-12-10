import { MongoClient } from 'mongodb';

let client;
let database;

export class DatabaseSetupError extends Error {}

// The unique index applies only to records that have a text username, so records in the same
// collection that were created by other software, and have no username, are left untouched.
async function ensureIndexes() {
  try {
    await database.collection('users').createIndex(
      { username: 1 },
      { name: 'username_unique', unique: true, partialFilterExpression: { username: { $type: 'string' } } }
    );
    await database.collection('actionItems').createIndex({ userId: 1, createdAt: 1 }, { name: 'userId_createdAt' });
  } catch (err) {
    throw new DatabaseSetupError(`Connected to MongoDB, but the required indexes could not be created: ${err.message}`);
  }
}

export async function connectDatabase(uri, databaseName) {
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  database = client.db(databaseName);
  await ensureIndexes();
  return client;
}

export function collection(name) {
  if (!database) throw new Error('The database is not connected.');
  return database.collection(name);
}

export async function closeDatabase() {
  if (client) await client.close();
}
