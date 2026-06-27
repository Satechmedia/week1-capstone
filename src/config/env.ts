import dotenv from 'dotenv';

dotenv.config();

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  port: parseInt(process.env.PORT ?? '4000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isTest: process.env.NODE_ENV === 'test',

  mongoUri: required('MONGODB_URI', 'mongodb://127.0.0.1:27017/fintech_wallet'),

  jwt: {
    accessSecret: required('JWT_ACCESS_SECRET', 'dev-access-secret'),
    refreshSecret: required('JWT_REFRESH_SECRET', 'dev-refresh-secret'),
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
  },

  // 32-byte key expressed as 64 hex chars.
  aesSecretKey: required(
    'AES_SECRET_KEY',
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
  ),

  limits: {
    debit: parseFloat(process.env.DEFAULT_DEBIT_LIMIT ?? '50000'),
    credit: parseFloat(process.env.DEFAULT_CREDIT_LIMIT ?? '100000'),
  },
};

export type Env = typeof env;
