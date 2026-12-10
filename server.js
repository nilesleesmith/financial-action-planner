import { config } from './config/index.js';
import { connectDatabase, closeDatabase, DatabaseSetupError } from './persistence/database.js';
import { createApp } from './app.js';

async function start() {
  let client;
  try {
    client = await connectDatabase(config.mongoUri, config.databaseName);
  } catch (err) {
    if (err instanceof DatabaseSetupError) {
      console.error(err.message);
      console.error('Run "npm run check-database" for details about the existing data.');
    } else {
      console.error('Could not connect to MongoDB. Check MONGODB_URI in .env, your network connection,');
      console.error('and that this computer\'s IP address is allowed in the MongoDB Atlas Network Access list.');
      console.error(err.message);
    }
    await closeDatabase();
    process.exit(1);
  }

  const server = createApp(client).listen(config.port, config.host, () => {
    console.log(`Financial Action Planner is running at http://${config.host}:${config.port}`);
  });

  const shutdown = () => {
    server.close(async () => {
      await closeDatabase();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
