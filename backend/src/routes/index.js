import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import authRoutes from './authRoutes.js';
import teacherRoutes from './teacherRoutes.js';
import classRoutes from './classRoutes.js';
import studentRoutes from './studentRoutes.js';
import teacherPortalRoutes from './teacherPortalRoutes.js';
import adminLogRoutes from './adminLogRoutes.js';
import adminDashboardRoutes from './adminDashboardRoutes.js';
import timetableRoutes from './timetableRoutes.js';
import substituteRoutes from './substituteRoutes.js';
import settingsRoutes from './settingsRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/teachers', teacherRoutes);
router.use('/classes', classRoutes);
router.use('/students', studentRoutes);
router.use('/teacher', teacherPortalRoutes);
router.use('/logs', adminLogRoutes);
router.use('/admin', adminDashboardRoutes);
router.use('/timetable', timetableRoutes);
router.use('/substitutes', substituteRoutes);
router.use('/settings', settingsRoutes);

export default router;
