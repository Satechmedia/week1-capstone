import { IUser } from '../models/User';
import { IWallet } from '../models/Wallet';
import { decrypt } from './crypto';

/** Mask all but the last 4 digits of a numeric string. */
function maskTail(value: string, visible = 4): string {
  if (value.length <= visible) return value;
  return '*'.repeat(value.length - visible) + value.slice(-visible);
}

/** Public-safe user representation (decrypts BVN then masks it). */
export function presentUser(user: IUser) {
  let bvnMasked = '***********';
  try {
    bvnMasked = maskTail(decrypt(user.bvnEncrypted));
  } catch {
    /* ignore decryption issues in presentation */
  }
  return {
    userId: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    accountNo: user.accountNo,
    bvn: bvnMasked,
    isKYCValidated: user.isKYCValidated,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function presentWallet(wallet: IWallet) {
  return {
    walletId: wallet._id.toString(),
    userId: wallet.userId.toString(),
    balance: wallet.balance,
    currency: wallet.currency,
    debitLimit: wallet.debitLimit,
    creditLimit: wallet.creditLimit,
    createdAt: wallet.createdAt,
    updatedAt: wallet.updatedAt,
  };
}
