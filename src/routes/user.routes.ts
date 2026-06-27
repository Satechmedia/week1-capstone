import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { me } from '../controllers/user.controller';

const router = Router();

router.get('/me', authenticate, me);

export default router;
