import mongoose from 'mongoose';
import { env } from '../config/env';

mongoose.set('strictQuery', true);

export async function connectDB(uri: string = env.mongoUri): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });
  return mongoose;
}

export async function disconnectDB(): Promise<void> {
  await mongoose.connection.close();
}
