import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { listTransactions } from '../services/wallet.service';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, type } = req.query as { page?: string; limit?: string; type?: string };
  const result = await listTransactions(req.userId!, {
    page: page ? Number(page) : undefined,
    limit: limit ? Number(limit) : undefined,
    type,
  });
  res.json({ success: true, data: result });
});
