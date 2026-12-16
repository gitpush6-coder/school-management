import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorize from '../middleware/authorize.js';
import { getAdminDashboard } from '../controllers/dashboardController.js';

const router = Router();

router.get('/dashboard', authenticate, authorize('admin'), getAdminDashboard);

export default router;
