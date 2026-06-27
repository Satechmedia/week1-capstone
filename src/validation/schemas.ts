import { z } from 'zod';

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[0-9]/, 'Password must contain a digit');

const pin = z
  .string()
  .regex(/^\d{4}$/, 'PIN must be exactly 4 digits');

// Nigerian BVN is an 11-digit number.
const bvn = z.string().regex(/^\d{11}$/, 'BVN must be exactly 11 digits');

const amount = z
  .number({ invalid_type_error: 'Amount must be a number' })
  .positive('Amount must be greater than zero')
  .finite();

export const registerSchema = z.object({
  body: z.object({
    fullName: z.string().min(2, 'Full name is too short').max(120),
    email: z.string().email('Invalid email address'),
    password,
    pin,
    bvn,
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
  }),
});

export const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(10, 'refreshToken is required'),
  }),
});

export const kycSchema = z.object({
  body: z.object({
    bvn,
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'dateOfBirth must be YYYY-MM-DD')
      .optional(),
  }),
});

export const fundSchema = z.object({
  body: z.object({
    amount,
    description: z.string().max(200).optional(),
  }),
});

export const transferSchema = z.object({
  body: z.object({
    recipientAccountNo: z.string().regex(/^\d{10}$/, 'recipientAccountNo must be 10 digits'),
    amount,
    pin,
    description: z.string().max(200).optional(),
  }),
});

export const withdrawSchema = z.object({
  body: z.object({
    amount,
    pin,
    bankCode: z.string().min(3).max(10),
    accountNumber: z.string().regex(/^\d{10}$/, 'accountNumber must be 10 digits'),
    accountName: z.string().min(2).max(120),
    description: z.string().max(200).optional(),
  }),
});

export const listTransactionsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    type: z.string().optional(),
  }),
});
