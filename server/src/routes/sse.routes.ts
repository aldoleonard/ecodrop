import { Router } from 'express';
import { getSseStream, postSseTicket } from '../controllers/sse.controller';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.post('/ticket', authenticate, postSseTicket);
router.get('/stream', getSseStream);

export default router;
