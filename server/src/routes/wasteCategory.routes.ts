import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getWasteCategories,
  patchWasteCategory,
  postWasteCategory,
  removeWasteCategory,
} from '../controllers/wasteCategory.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import {
  createWasteCategorySchema,
  listWasteCategoriesSchema,
  updateWasteCategorySchema,
  wasteCategoryIdParamSchema,
} from '../validators/wasteCategory.validator';

const router = Router();

router.get('/', validate(listWasteCategoriesSchema), getWasteCategories);
router.post('/', authenticate, authorize(Role.ADMIN), validate(createWasteCategorySchema), postWasteCategory);
router.patch('/:id', authenticate, authorize(Role.ADMIN), validate(updateWasteCategorySchema), patchWasteCategory);
router.delete('/:id', authenticate, authorize(Role.ADMIN), validate(wasteCategoryIdParamSchema), removeWasteCategory);

export default router;
