import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { presentUser, presentWallet } from '../utils/present';
import { getWalletByUserId } from '../services/wallet.service';

export const me = asyncHandler(async (req: Request, res: Response) => {
  const wallet = await getWalletByUserId(req.userId!);
  res.json({
    success: true,
    data: {
      user: presentUser(req.user!),
      wallet: presentWallet(wallet),
    },
  });
});
