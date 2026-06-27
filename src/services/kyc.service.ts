import { User } from '../models/User';
import { decrypt, sha256 } from '../utils/crypto';
import { ApiError } from '../utils/ApiError';

/**
 * KYC compliance check.
 *
 * The customer re-submits their BVN. We:
 *   1. confirm it matches the BVN captured at registration (compare SHA-256
 *      hashes — no need to decrypt for the match),
 *   2. run a mock BVN bureau validation (format + checksum-style rule),
 *   3. mark the user KYC-validated.
 *
 * In production step 2 would call a real KYC/BVN verification provider.
 */
export async function verifyKYC(userId: string, bvn: string) {
  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.notFound('User not found');
  }

  if (user.isKYCValidated) {
    return user;
  }

  // 1. Must match the BVN on record.
  if (sha256(bvn) !== user.bvnHash) {
    throw ApiError.badRequest('Submitted BVN does not match the BVN on record');
  }

  // Sanity check that AES decryption round-trips to the same value.
  const onRecord = decrypt(user.bvnEncrypted);
  if (onRecord !== bvn) {
    throw ApiError.badRequest('BVN verification failed');
  }

  // 2. Mock bureau validation: 11 digits, not all identical.
  const isValidFormat = /^\d{11}$/.test(bvn);
  const isAllSame = /^(\d)\1{10}$/.test(bvn);
  if (!isValidFormat || isAllSame) {
    throw ApiError.unprocessable('BVN failed verification with the bureau');
  }

  user.isKYCValidated = true;
  await user.save();
  return user;
}
