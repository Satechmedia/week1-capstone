import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { verifyKYC } from '../services/kyc.service';
import { presentUser } from '../utils/present';

export const submitKYC = asyncHandler(async (req: Request, res: Response) => {
  const user = await verifyKYC(req.userId!, req.body.bvn);
  res.json({
    success: true,
    message: 'KYC verification successful. Wallet operations are now enabled.',
    data: { user: presentUser(user) },
  });
});
