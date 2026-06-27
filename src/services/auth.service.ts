import mongoose from 'mongoose';
import { User, IUser } from '../models/User';
import { Wallet } from '../models/Wallet';
import { hashSecret, verifySecret } from '../utils/password';
import { encrypt, sha256 } from '../utils/crypto';
import { generateAccountNumber } from '../utils/account';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { ApiError } from '../utils/ApiError';
import { env } from '../config/env';

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  pin: string;
  bvn: string;
}

function tokensFor(user: IUser) {
  const payload = { sub: user._id.toString(), email: user.email };
  return {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
  };
}

/**
 * Register a new customer:
 *   - hash password & PIN (bcrypt)
 *   - AES-encrypt the BVN, SHA-256 hash it for uniqueness checks
 *   - generate a unique account number
 *   - create a wallet with default credit/debit limits
 * KYC is NOT yet validated — the customer must complete /kyc/verify.
 */
export async function registerUser(input: RegisterInput) {
  const email = input.email.toLowerCase().trim();

  const existing = await User.findOne({ email });
  if (existing) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const bvnHash = sha256(input.bvn);
  const bvnExisting = await User.findOne({ bvnHash });
  if (bvnExisting) {
    throw ApiError.conflict('This BVN is already linked to an account');
  }

  const [passwordHash, pinHash] = await Promise.all([
    hashSecret(input.password),
    hashSecret(input.pin),
  ]);

  // Generate a unique account number (retry on the rare clash).
  let accountNo = generateAccountNumber();
  for (let attempts = 0; attempts < 5; attempts += 1) {
    const clash = await User.findOne({ accountNo });
    if (!clash) break;
    accountNo = generateAccountNumber();
  }

  const session = await mongoose.startSession();
  try {
    let createdUser!: IUser;
    await session.withTransaction(async () => {
      const [user] = await User.create(
        [
          {
            fullName: input.fullName.trim(),
            email,
            passwordHash,
            pinHash,
            bvnEncrypted: encrypt(input.bvn),
            bvnHash,
            isKYCValidated: false,
            accountNo,
          },
        ],
        { session }
      );

      await Wallet.create(
        [
          {
            userId: user._id,
            balance: 0,
            debitLimit: env.limits.debit,
            creditLimit: env.limits.credit,
          },
        ],
        { session }
      );

      createdUser = user;
    });

    const tokens = tokensFor(createdUser);
    return { user: createdUser, ...tokens };
  } catch (err) {
    // Fallback for standalone Mongo (no replica set => no transactions):
    // create without a session.
    if (isTransactionUnsupported(err)) {
      return registerWithoutTransaction(input, {
        email,
        passwordHash,
        pinHash,
        bvnHash,
        accountNo,
      });
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

interface PreparedRegister {
  email: string;
  passwordHash: string;
  pinHash: string;
  bvnHash: string;
  accountNo: string;
}

async function registerWithoutTransaction(input: RegisterInput, prepared: PreparedRegister) {
  const user = await User.create({
    fullName: input.fullName.trim(),
    email: prepared.email,
    passwordHash: prepared.passwordHash,
    pinHash: prepared.pinHash,
    bvnEncrypted: encrypt(input.bvn),
    bvnHash: prepared.bvnHash,
    isKYCValidated: false,
    accountNo: prepared.accountNo,
  });

  await Wallet.create({
    userId: user._id,
    balance: 0,
    debitLimit: env.limits.debit,
    creditLimit: env.limits.credit,
  });

  const tokens = tokensFor(user);
  return { user, ...tokens };
}

function isTransactionUnsupported(err: unknown): boolean {
  const message = (err as { message?: string })?.message ?? '';
  const code = (err as { code?: number })?.code;
  return (
    message.includes('Transaction numbers are only allowed on a replica set') ||
    message.includes('replica set') ||
    message.includes('mongos') ||
    code === 20 ||
    code === 263
  );
}

export async function loginUser(email: string, password: string) {
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  const ok = await verifySecret(password, user.passwordHash);
  if (!ok) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  const tokens = tokensFor(user);
  return { user, ...tokens };
}

export async function refreshTokens(refreshToken: string) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }
  if (payload.type !== 'refresh') {
    throw ApiError.unauthorized('Invalid token type');
  }
  const user = await User.findById(payload.sub);
  if (!user) {
    throw ApiError.unauthorized('User no longer exists');
  }
  return tokensFor(user);
}
