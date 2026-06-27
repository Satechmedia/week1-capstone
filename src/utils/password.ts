import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;

/** Hash a password / PIN using bcrypt (salted, one-way). */
export async function hashSecret(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

/** Verify a plaintext password / PIN against a stored bcrypt hash. */
export async function verifySecret(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
