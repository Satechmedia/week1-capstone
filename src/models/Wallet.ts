import { Schema, model, Document, Types } from 'mongoose';

/**
 * Wallets (per ERM diagram):
 *   WalletId (PK), UserId (FK), Balance, DebitLimit, CreditLimit,
 *   CreatedAt, LastUpdatedAt
 *
 * DebitLimit  : maximum total amount that may be DEBITED in a rolling 24h window.
 * CreditLimit : maximum total amount that may be CREDITED in a rolling 24h window.
 */
export interface IWallet extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  balance: number;
  currency: string;
  debitLimit: number;
  creditLimit: number;
  createdAt: Date;
  updatedAt: Date;
}

const walletSchema = new Schema<IWallet>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    balance: { type: Number, required: true, default: 0, min: 0 },
    currency: { type: String, required: true, default: 'NGN' },
    debitLimit: { type: Number, required: true },
    creditLimit: { type: Number, required: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        const r = ret as Record<string, unknown>;
        r.walletId = r._id;
        delete r._id;
        delete r.__v;
        return r;
      },
    },
  }
);

export const Wallet = model<IWallet>('Wallet', walletSchema);
