import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getDropPointDetail,
  getDropPointEvacuations,
  getDropPoints,
  patchDropPoint,
  postDropPoint,
  postEvacuateDropPoint,
  removeDropPoint,
} from '../controllers/dropPoint.controller';
import { authenticate, authorize, optionalAuthenticate } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import {
  createDropPointSchema,
  dropPointIdParamSchema,
  evacuateDropPointSchema,
  listDropPointsSchema,
  listEvacuationsSchema,
  updateDropPointSchema,
} from '../validators/dropPoint.validator';

const router = Router();

router.get('/', validate(listDropPointsSchema), getDropPoints);
router.get('/:id', optionalAuthenticate, validate(dropPointIdParamSchema), getDropPointDetail);
router.post('/', authenticate, authorize(Role.ADMIN), validate(createDropPointSchema), postDropPoint);
router.patch('/:id', authenticate, authorize(Role.ADMIN), validate(updateDropPointSchema), patchDropPoint);
router.delete('/:id', authenticate, authorize(Role.ADMIN), validate(dropPointIdParamSchema), removeDropPoint);
router.post(
  '/:id/evacuate',
  authenticate,
  authorize(Role.ADMIN),
  validate(evacuateDropPointSchema),
  postEvacuateDropPoint
);
router.get(
  '/:id/evacuations',
  authenticate,
  authorize(Role.ADMIN),
  validate(listEvacuationsSchema),
  getDropPointEvacuations
);

export default router;
