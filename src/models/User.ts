import { Schema, model, Document, Types } from 'mongoose';

/**
 * Users (per ERM diagram):
 *   UserId (PK), FullName, PasswordHash, Email, BVN, IsKYCValidated,
 *   AccountNo, CreatedAt, LastUpdatedAt, PIN
 *
 * Sensitive fields:
 *   - PasswordHash : bcrypt hash (one-way)
 *   - PIN          : bcrypt hash (one-way) — used to authorise debits
 *   - BVN          : AES-256 encrypted (reversible, for KYC), plus a SHA-256
 *                    hash (bvnHash) for uniqueness lookups without decryption.
 */
export interface IUser extends Document {
  _id: Types.ObjectId;
  fullName: string;
  email: string;
  passwordHash: string;
  pinHash: string;
  bvnEncrypted: string;
  bvnHash: string;
  isKYCValidated: boolean;
  accountNo: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true },
    pinHash: { type: String, required: true },
    bvnEncrypted: { type: String, required: true },
    bvnHash: { type: String, required: true, unique: true, index: true },
    isKYCValidated: { type: Boolean, default: false },
    accountNo: { type: String, required: true, unique: true, index: true },
  },
  {
    timestamps: true, // createdAt / updatedAt -> maps to CreatedAt / LastUpdatedAt
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        const r = ret as Record<string, unknown>;
        r.userId = r._id;
        delete r._id;
        delete r.__v;
        // Never leak secrets.
        delete r.passwordHash;
        delete r.pinHash;
        delete r.bvnEncrypted;
        delete r.bvnHash;
        return r;
      },
    },
  }
);

export const User = model<IUser>('User', userSchema);
