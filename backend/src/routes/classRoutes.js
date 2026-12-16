import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorize from '../middleware/authorize.js';
import {
  getClasses,
  createClass,
  updateClass,
  updateClassStatus,
  getClassAssignments,
  assignTeacher,
  updateAssignment,
} from '../controllers/classController.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/', getClasses);
router.post('/', createClass);
router.patch('/:classId', updateClass);
router.patch('/:classId/status', updateClassStatus);
router.get('/:classId/assignments', getClassAssignments);
router.post('/:classId/assignments', assignTeacher);
router.patch('/:classId/assignments/:teacherUid', updateAssignment);

export default router;
