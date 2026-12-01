import { NextFunction, Request, Response, Router } from 'express';
import { Role } from '@prisma/client';
import {
  getAdminPayouts,
  patchProcessPayout,
  patchRejectPayout,
} from '../controllers/payout.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { uploadProofImage } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate';
import { dispatchPayoutViaGateway } from '../services/disbursement.service';
import { sendSuccess } from '../utils/apiResponse';
import {
  listAdminPayoutsSchema,
  payoutIdParamSchema,
  rejectPayoutSchema,
} from '../validators/payout.validator';

const router = Router();

router.use(authenticate, authorize(Role.ADMIN));

router.get('/', validate(listAdminPayoutsSchema), getAdminPayouts);
router.patch('/:id/process', validate(payoutIdParamSchema), uploadProofImage, patchProcessPayout);
router.post(
  '/:id/dispatch-gateway',
  validate(payoutIdParamSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await dispatchPayoutViaGateway(String(req.params.id), req.user!.id);
      sendSuccess(res, {
        statusCode: 202,
        message: `Disbursement dikirim ke gateway (${updated.disbursementProvider})`,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }
);
router.patch('/:id/reject', validate(rejectPayoutSchema), patchRejectPayout);

export default router;
