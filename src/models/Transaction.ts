import { Schema, model, Document, Types } from 'mongoose';

/**
 * Transactions (per ERM diagram):
 *   Id (PK), WalletId (FK), Amount, Type, Date, Description,
 *   CreatedAt, LastUpdatedAt
 */
export enum TransactionType {
  FUNDING = 'FUNDING', // money in (credit)
  WITHDRAWAL = 'WITHDRAWAL', // money out to external bank (debit)
  TRANSFER_IN = 'TRANSFER_IN', // received from another wallet (credit)
  TRANSFER_OUT = 'TRANSFER_OUT', // sent to another wallet (debit)
}

export enum TransactionDirection {
  CREDIT = 'CREDIT',
  DEBIT = 'DEBIT',
}

export enum TransactionStatus {
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  PENDING = 'PENDING',
}

export interface ITransaction extends Document {
  _id: Types.ObjectId;
  walletId: Types.ObjectId;
  amount: number;
  type: TransactionType;
  direction: TransactionDirection;
  status: TransactionStatus;
  balanceAfter: number;
  reference: string;
  description: string;
  date: Date;
  createdAt: Date;
  updatedAt: Date;
}

const transactionSchema = new Schema<ITransaction>(
  {
    walletId: {
      type: Schema.Types.ObjectId,
      ref: 'Wallet',
      required: true,
      index: true,
    },
    amount: { type: Number, required: true, min: 0 },
    type: { type: String, enum: Object.values(TransactionType), required: true },
    direction: {
      type: String,
      enum: Object.values(TransactionDirection),
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(TransactionStatus),
      default: TransactionStatus.SUCCESS,
    },
    balanceAfter: { type: Number, required: true },
    reference: { type: String, required: true, unique: true, index: true },
    description: { type: String, default: '' },
    date: { type: Date, default: () => new Date() },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        const r = ret as Record<string, unknown>;
        r.id = r._id;
        delete r._id;
        delete r.__v;
        return r;
      },
    },
  }
);

export const Transaction = model<ITransaction>('Transaction', transactionSchema);
