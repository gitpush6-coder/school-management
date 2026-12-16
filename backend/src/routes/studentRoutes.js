import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorize from '../middleware/authorize.js';
import {
  getStudents,
  createStudent,
  updateStudent,
  updateStudentStatus,
} from '../controllers/studentController.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/', getStudents);
router.post('/', createStudent);
router.patch('/:studentId', updateStudent);
router.patch('/:studentId/status', updateStudentStatus);

export default router;
