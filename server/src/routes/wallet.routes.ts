import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getMyWalletAchievements,
  getMyWalletLedger,
  getMyWalletSummary,
  postClaimMonthlyChallenge,
} from '../controllers/wallet.controller';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();

router.use(authenticate, authorize(Role.USER));

router.get('/summary', getMyWalletSummary);
router.get('/ledger', getMyWalletLedger);
router.get('/achievements', getMyWalletAchievements);
router.post('/challenge/claim', postClaimMonthlyChallenge);

export default router;
