import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorize from '../middleware/authorize.js';
import { getMyAssignedClasses } from '../controllers/classController.js';
import { getTeacherDashboard } from '../controllers/dashboardController.js';
import {
  getMyStudents,
  getMyClassStudents,
} from '../controllers/studentController.js';
import {
  getMyLogs,
  getMyLogById,
  createLog,
  updateLog,
  submitLog,
} from '../controllers/dailyLogController.js';
import reportController from '../controllers/reportController.js';
import timetableController from '../controllers/timetableController.js';
import substituteController from '../controllers/substituteController.js';

const router = Router();

router.use(authenticate, authorize('teacher'));

router.get('/dashboard', getTeacherDashboard);
router.get('/classes', getMyAssignedClasses);
router.get('/students', getMyStudents);
router.get('/classes/:classId/students', getMyClassStudents);

router.get('/logs', getMyLogs);
router.get('/logs/:logId', getMyLogById);
router.post('/logs', createLog);
router.patch('/logs/:logId', updateLog);
router.post('/logs/:logId/submit', submitLog);

router.get('/reports/monthly', reportController.getMonthlyReport);
router.get('/timetable', timetableController.getMyTimetable);
router.get('/substitutes', substituteController.getMySubstitutes);

export default router;
