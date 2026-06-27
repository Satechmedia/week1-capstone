import { Router } from 'express';
import authRoutes from './auth.routes';
import kycRoutes from './kyc.routes';
import userRoutes from './user.routes';
import walletRoutes from './wallet.routes';
import transactionRoutes from './transaction.routes';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, status: 'ok', service: 'fintech-wallet-api' });
});

router.use('/auth', authRoutes);
router.use('/kyc', kycRoutes);
router.use('/users', userRoutes);
router.use('/wallets', walletRoutes);
router.use('/transactions', transactionRoutes);

export default router;
