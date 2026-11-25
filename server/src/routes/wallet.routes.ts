import { Router } from 'express';
import { Role } from '@prisma/client';
import { getMyWalletLedger, getMyWalletSummary } from '../controllers/wallet.controller';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();

router.use(authenticate, authorize(Role.USER));

router.get('/summary', getMyWalletSummary);
router.get('/ledger', getMyWalletLedger);

export default router;
