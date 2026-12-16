import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorize from '../middleware/authorize.js';
import {
  getAdminLogs,
  getAdminLogById,
  reviewLog,
  reopenLog,
} from '../controllers/dailyLogController.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/', getAdminLogs);
router.get('/:logId', getAdminLogById);
router.post('/:logId/review', reviewLog);
router.post('/:logId/reopen', reopenLog);

export default router;
