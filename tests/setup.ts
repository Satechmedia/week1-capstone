import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/db/connect';

// Use a dedicated local test database so we never touch dev data.
const TEST_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/fintech_wallet_test';

beforeAll(async () => {
  await connectDB(TEST_URI);
});

afterEach(async () => {
  // Wipe every collection between tests for isolation.
  const collections = mongoose.connection.collections;
  await Promise.all(
    Object.values(collections).map((c) => c.deleteMany({}))
  );
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});
