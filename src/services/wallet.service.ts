import crypto from 'crypto';
import { Types } from 'mongoose';
import { Wallet, IWallet } from '../models/Wallet';
import { User } from '../models/User';
import {
  Transaction,
  TransactionType,
  TransactionDirection,
  TransactionStatus,
} from '../models/Transaction';
import { verifySecret } from '../utils/password';
import { ApiError } from '../utils/ApiError';

const DAY_MS = 24 * 60 * 60 * 1000;

function reference(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${crypto.randomBytes(5).toString('hex')}`.toUpperCase();
}

export async function getWalletByUserId(userId: string | Types.ObjectId): Promise<IWallet> {
  const wallet = await Wallet.findOne({ userId });
  if (!wallet) {
    throw ApiError.notFound('Wallet not found for this user');
  }
  return wallet;
}

/**
 * Sum of successful transactions of a given direction for a wallet within the
 * trailing 24 hours. Used to enforce rolling credit / debit limits.
 */
async function rollingDirectionTotal(
  walletId: Types.ObjectId,
  direction: TransactionDirection
): Promise<number> {
  const since = new Date(Date.now() - DAY_MS);
  const result = await Transaction.aggregate<{ total: number }>([
    {
      $match: {
        walletId,
        direction,
        status: TransactionStatus.SUCCESS,
        createdAt: { $gte: since },
      },
    },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return result[0]?.total ?? 0;
}

async function assertWithinCreditLimit(wallet: IWallet, amount: number): Promise<void> {
  const used = await rollingDirectionTotal(wallet._id, TransactionDirection.CREDIT);
  if (used + amount > wallet.creditLimit) {
    throw ApiError.unprocessable(
      `Credit limit exceeded. Daily credit limit is ${wallet.creditLimit}; ` +
        `already credited ${used} in the last 24h.`
    );
  }
}

async function assertWithinDebitLimit(wallet: IWallet, amount: number): Promise<void> {
  const used = await rollingDirectionTotal(wallet._id, TransactionDirection.DEBIT);
  if (used + amount > wallet.debitLimit) {
    throw ApiError.unprocessable(
      `Debit limit exceeded. Daily debit limit is ${wallet.debitLimit}; ` +
        `already debited ${used} in the last 24h.`
    );
  }
}

async function verifyPin(userId: Types.ObjectId, pin: string): Promise<void> {
  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.notFound('User not found');
  }
  const ok = await verifySecret(pin, user.pinHash);
  if (!ok) {
    throw ApiError.unauthorized('Invalid transaction PIN');
  }
}

/** Atomically credit a wallet, returning the updated document. */
async function creditWallet(walletId: Types.ObjectId, amount: number): Promise<IWallet> {
  const updated = await Wallet.findByIdAndUpdate(
    walletId,
    { $inc: { balance: amount } },
    { new: true }
  );
  if (!updated) throw ApiError.notFound('Wallet not found');
  return updated;
}

/** Atomically debit a wallet only if sufficient funds; returns updated doc or throws. */
async function debitWallet(walletId: Types.ObjectId, amount: number): Promise<IWallet> {
  const updated = await Wallet.findOneAndUpdate(
    { _id: walletId, balance: { $gte: amount } },
    { $inc: { balance: -amount } },
    { new: true }
  );
  if (!updated) {
    throw ApiError.unprocessable('Insufficient wallet balance');
  }
  return updated;
}

function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/* -------------------------------------------------------------------------- */
/*  FUNDING                                                                    */
/* -------------------------------------------------------------------------- */

export async function fundWallet(userId: string, amountRaw: number, description?: string) {
  const amount = roundMoney(amountRaw);
  const wallet = await getWalletByUserId(userId);

  await assertWithinCreditLimit(wallet, amount);

  const updated = await creditWallet(wallet._id, amount);

  const txn = await Transaction.create({
    walletId: wallet._id,
    amount,
    type: TransactionType.FUNDING,
    direction: TransactionDirection.CREDIT,
    status: TransactionStatus.SUCCESS,
    balanceAfter: updated.balance,
    reference: reference('FUND'),
    description: description ?? 'Wallet funding',
  });

  return { wallet: updated, transaction: txn };
}

/* -------------------------------------------------------------------------- */
/*  INTRA-WALLET TRANSFER                                                      */
/* -------------------------------------------------------------------------- */

export async function transferFunds(params: {
  senderUserId: string;
  recipientAccountNo: string;
  amount: number;
  pin: string;
  description?: string;
}) {
  const amount = roundMoney(params.amount);

  const senderWallet = await getWalletByUserId(params.senderUserId);

  const recipientUser = await User.findOne({ accountNo: params.recipientAccountNo });
  if (!recipientUser) {
    throw ApiError.notFound('Recipient account not found');
  }
  if (recipientUser._id.equals(senderWallet.userId)) {
    throw ApiError.badRequest('You cannot transfer to your own wallet');
  }
  if (!recipientUser.isKYCValidated) {
    throw ApiError.unprocessable('Recipient has not completed KYC');
  }
  const recipientWallet = await getWalletByUserId(recipientUser._id);

  await verifyPin(senderWallet.userId, params.pin);
  await assertWithinDebitLimit(senderWallet, amount);

  // Atomic debit of sender (guards against overdraft / races).
  const updatedSender = await debitWallet(senderWallet._id, amount);

  let updatedRecipient;
  try {
    updatedRecipient = await creditWallet(recipientWallet._id, amount);
  } catch (err) {
    // Compensate: refund the sender if crediting the recipient failed.
    await creditWallet(senderWallet._id, amount);
    throw err;
  }

  const ref = reference('TRF');
  const [debitTxn, creditTxn] = await Promise.all([
    Transaction.create({
      walletId: senderWallet._id,
      amount,
      type: TransactionType.TRANSFER_OUT,
      direction: TransactionDirection.DEBIT,
      status: TransactionStatus.SUCCESS,
      balanceAfter: updatedSender.balance,
      reference: `${ref}_OUT`,
      description:
        params.description ?? `Transfer to ${recipientUser.fullName} (${params.recipientAccountNo})`,
    }),
    Transaction.create({
      walletId: recipientWallet._id,
      amount,
      type: TransactionType.TRANSFER_IN,
      direction: TransactionDirection.CREDIT,
      status: TransactionStatus.SUCCESS,
      balanceAfter: updatedRecipient.balance,
      reference: `${ref}_IN`,
      description: params.description ?? 'Transfer received',
    }),
  ]);

  return {
    wallet: updatedSender,
    transaction: debitTxn,
    counterpart: { accountNo: params.recipientAccountNo, reference: creditTxn.reference },
  };
}

/* -------------------------------------------------------------------------- */
/*  EXTERNAL WITHDRAWAL                                                        */
/* -------------------------------------------------------------------------- */

export async function withdrawFunds(params: {
  userId: string;
  amount: number;
  pin: string;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  description?: string;
}) {
  const amount = roundMoney(params.amount);
  const wallet = await getWalletByUserId(params.userId);

  await verifyPin(wallet.userId, params.pin);
  await assertWithinDebitLimit(wallet, amount);

  const updated = await debitWallet(wallet._id, amount);

  const txn = await Transaction.create({
    walletId: wallet._id,
    amount,
    type: TransactionType.WITHDRAWAL,
    direction: TransactionDirection.DEBIT,
    status: TransactionStatus.SUCCESS,
    balanceAfter: updated.balance,
    reference: reference('WTH'),
    description:
      params.description ??
      `Withdrawal to ${params.accountName} (${params.accountNumber}/${params.bankCode})`,
  });

  return { wallet: updated, transaction: txn };
}

/* -------------------------------------------------------------------------- */
/*  TRANSACTION HISTORY                                                        */
/* -------------------------------------------------------------------------- */

export async function listTransactions(
  userId: string,
  opts: { page?: number; limit?: number; type?: string }
) {
  const wallet = await getWalletByUserId(userId);
  const page = Math.max(1, opts.page ?? 1);
  const limit = Math.min(100, Math.max(1, opts.limit ?? 20));
  const filter: Record<string, unknown> = { walletId: wallet._id };
  if (opts.type) filter.type = opts.type;

  const [items, total] = await Promise.all([
    Transaction.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Transaction.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}
