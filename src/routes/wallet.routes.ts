import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { requireKYC } from '../middleware/requireKYC';
import { validate } from '../middleware/validate';
import { fundSchema, transferSchema, withdrawSchema } from '../validation/schemas';
import { getMyWallet, fund, transfer, withdraw } from '../controllers/wallet.controller';

const router = Router();

// All wallet routes require authentication.
router.use(authenticate);

router.get('/me', getMyWallet);

// Money-movement routes additionally require KYC.
router.post('/fund', requireKYC, validate(fundSchema), fund);
router.post('/transfer', requireKYC, validate(transferSchema), transfer);
router.post('/withdraw', requireKYC, validate(withdrawSchema), withdraw);

export default router;
