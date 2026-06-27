import { createApp } from './app';
import { connectDB } from './db/connect';
import { env } from './config/env';

async function bootstrap(): Promise<void> {
  await connectDB();
  // eslint-disable-next-line no-console
  console.log(`✓ Connected to MongoDB at ${env.mongoUri}`);

  const app = createApp();
  app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`✓ Fintech Wallet API listening on http://localhost:${env.port}`);
    // eslint-disable-next-line no-console
    console.log(`  Frontend:  http://localhost:${env.port}/`);
    // eslint-disable-next-line no-console
    console.log(`  Health:    http://localhost:${env.port}/api/health`);
  });
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start server:', err);
  process.exit(1);
});
