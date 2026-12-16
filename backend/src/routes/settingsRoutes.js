import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorize from '../middleware/authorize.js';
import settingsController from '../controllers/settingsController.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/', settingsController.getSettings);
router.put('/', settingsController.updateSettings);

export default router;
