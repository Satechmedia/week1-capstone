import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { kycSchema } from '../validation/schemas';
import { submitKYC } from '../controllers/kyc.controller';

const router = Router();

router.post('/verify', authenticate, validate(kycSchema), submitKYC);

export default router;
