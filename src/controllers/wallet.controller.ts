import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import {
  getWalletByUserId,
  fundWallet,
  transferFunds,
  withdrawFunds,
} from '../services/wallet.service';
import { presentWallet } from '../utils/present';

export const getMyWallet = asyncHandler(async (req: Request, res: Response) => {
  const wallet = await getWalletByUserId(req.userId!);
  res.json({ success: true, data: { wallet: presentWallet(wallet) } });
});

export const fund = asyncHandler(async (req: Request, res: Response) => {
  const { amount, description } = req.body;
  const { wallet, transaction } = await fundWallet(req.userId!, amount, description);
  res.status(201).json({
    success: true,
    message: 'Wallet funded successfully',
    data: { wallet: presentWallet(wallet), transaction },
  });
});

export const transfer = asyncHandler(async (req: Request, res: Response) => {
  const { recipientAccountNo, amount, pin, description } = req.body;
  const result = await transferFunds({
    senderUserId: req.userId!,
    recipientAccountNo,
    amount,
    pin,
    description,
  });
  res.status(201).json({
    success: true,
    message: 'Transfer successful',
    data: {
      wallet: presentWallet(result.wallet),
      transaction: result.transaction,
      counterpart: result.counterpart,
    },
  });
});

export const withdraw = asyncHandler(async (req: Request, res: Response) => {
  const { amount, pin, bankCode, accountNumber, accountName, description } = req.body;
  const { wallet, transaction } = await withdrawFunds({
    userId: req.userId!,
    amount,
    pin,
    bankCode,
    accountNumber,
    accountName,
    description,
  });
  res.status(201).json({
    success: true,
    message: 'Withdrawal successful',
    data: { wallet: presentWallet(wallet), transaction },
  });
});
