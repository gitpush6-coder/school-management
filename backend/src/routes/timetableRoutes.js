import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorize from '../middleware/authorize.js';
import timetableController from '../controllers/timetableController.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/', timetableController.getSlots);
router.post('/', timetableController.createSlot);
router.patch('/:slotId', timetableController.updateSlot);
router.patch('/:slotId/status', timetableController.updateSlotStatus);

export default router;
