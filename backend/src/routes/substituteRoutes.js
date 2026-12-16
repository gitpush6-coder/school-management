import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorize from '../middleware/authorize.js';
import substituteController from '../controllers/substituteController.js';

const router = Router();

router.use(authenticate, authorize('admin'));

// Absence routes registered before /:subId routes
router.post('/absences', substituteController.createAbsence);
router.get('/absences', substituteController.listAbsences);
router.get('/absences/:absenceId', substituteController.getAbsenceById);
router.patch('/absences/:absenceId/cancel', substituteController.cancelAbsence);
router.get(
  '/absences/:absenceId/suggestions',
  substituteController.getSubstituteSuggestions
);

router.get('/', substituteController.listSubstitutes);
router.post('/', substituteController.confirmSubstitute);
router.patch('/:subId/cancel', substituteController.cancelSubstitute);

export default router;
