import crypto from 'crypto';
import { env } from '../config/env';

/**
 * Data Encryption (AES) and Data Hashing (SHA-256) utilities.
 *
 * Implements the algorithms described in the Week 4 "Security and Fraud
 * Prevention" slides:
 *   - AES Encryption / Decryption using AES-256-CBC with PKCS padding and a
 *     random 16-byte IV, base64-encoded output.
 *   - SHA-256 one-way hashing (irreversible) for deterministic lookups.
 */

const ALGORITHM = 'aes-256-cbc';
const IV_LENGTH = 16; // 128-bit IV, matches generate_random_iv(16)

/**
 * Derive a 32-byte key from the configured secret. If the secret is a 64-char
 * hex string we use it directly; otherwise we SHA-256 it to obtain 32 bytes.
 */
function getKey(): Buffer {
  const secret = env.aesSecretKey;
  if (/^[0-9a-fA-F]{64}$/.test(secret)) {
    return Buffer.from(secret, 'hex');
  }
  return crypto.createHash('sha256').update(secret).digest();
}

/**
 * AES Encryption.
 *   key  = key bytes (32)
 *   iv   = generate_random_iv(16)
 *   cipher = init_cipher("AES/CBC/PKCS5Padding", ENCRYPT, key, iv)
 *   cipherText = cipher.encrypt(inputBytes)
 *   return base64_encode(iv + cipherText)
 *
 * The IV is prepended to the ciphertext (and the whole thing base64-encoded)
 * so decryption is self-contained.
 */
export function encrypt(plainText: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  // Store as iv:cipher both base64 for clarity.
  return `${iv.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * AES Decryption.
 *   cipher = init_cipher("AES/CBC/PKCS5Padding", DECRYPT, key, iv)
 *   plainTextBytes = cipher.decrypt(base64_decode(cipherText))
 *   return to_string(plainTextBytes)
 */
export function decrypt(payload: string): string {
  const key = getKey();
  const [ivB64, dataB64] = payload.split(':');
  if (!ivB64 || !dataB64) {
    throw new Error('Invalid encrypted payload format');
  }
  const iv = Buffer.from(ivB64, 'base64');
  const encrypted = Buffer.from(dataB64, 'base64');
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
}

/**
 * Data Hashing (SHA-256) — irreversible, fixed length, deterministic.
 * Used here for deterministic uniqueness lookups of sensitive values
 * (e.g. BVN) without storing them in plaintext.
 */
export function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}
