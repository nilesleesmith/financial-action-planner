// Confirms that the settings in .env can reach MongoDB, reports what the database already holds,
// and checks for records that would conflict with the indexes the application needs. Reads only.
import { MongoClient } from 'mongodb';
import { config } from '../config/index.js';

const client = new MongoClient(config.mongoUri, { serverSelectionTimeoutMS: 10000 });

try {
  await client.connect();
  const database = client.db(config.databaseName);
  console.log(`Connected to database "${config.databaseName}".`);

  const collections = (await database.listCollections({}, { nameOnly: true }).toArray()).map((entry) => entry.name).sort();
  console.log(`Collections: ${collections.length > 0 ? collections.join(', ') : 'none yet'}`);

  if (collections.includes('users')) {
    const users = database.collection('users');
    const accounts = await users.countDocuments({ username: { $type: 'string' } });
    const other = await users.countDocuments({ username: { $not: { $type: 'string' } } });
    const duplicates = await users.aggregate([
      { $match: { username: { $type: 'string' } } },
      { $group: { _id: '$username', count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } }
    ]).toArray();
    console.log(`users: ${accounts} with a username, ${other} without one (left untouched by the application).`);
    if (duplicates.length > 0) {
      console.log(`Usernames used more than once: ${duplicates.map((entry) => entry._id).join(', ')}`);
      console.log('These must be made unique before the application can start.');
      process.exitCode = 1;
    }
    const indexes = (await users.indexes()).map((index) => index.name);
    console.log(`users indexes: ${indexes.join(', ')}`);
  }
} catch (err) {
  console.error('Could not connect to MongoDB:', err.message);
  console.error('Check MONGODB_URI in .env and the MongoDB Atlas Network Access list.');
  process.exitCode = 1;
} finally {
  await client.close();
}
