import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorize from '../middleware/authorize.js';
import {
  getTeachers,
  createTeacher,
  updateTeacherStatus,
} from '../controllers/teacherController.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/', getTeachers);
router.post('/', createTeacher);
router.patch('/:uid/status', updateTeacherStatus);

export default router;
