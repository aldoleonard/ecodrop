import { Router } from 'express';
import {
  getNotifications,
  patchReadAllNotifications,
  patchReadNotification,
} from '../controllers/notification.controller';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.use(authenticate);

router.get('/', getNotifications);
router.patch('/read-all', patchReadAllNotifications);
router.patch('/:id/read', patchReadNotification);

export default router;
