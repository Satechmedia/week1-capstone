import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { listTransactionsSchema } from '../validation/schemas';
import { list } from '../controllers/transaction.controller';

const router = Router();

router.get('/', authenticate, validate(listTransactionsSchema), list);

export default router;
