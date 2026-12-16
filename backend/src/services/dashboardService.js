import { adminDb } from '../config/firebaseAdmin.js';
import { ServiceError } from './teacherService.js';
import classService from './classService.js';
import studentService from './studentService.js';
import dailyLogService from './dailyLogService.js';

export function createDashboardService({
  db,
  classesSvc = classService,
  studentsSvc = studentService,
  logsSvc = dailyLogService,
} = {}) {
  function ensureDb() {
    if (!db) {
      throw new ServiceError('Firestore service is not configured', 503);
    }
  }

  async function getCount(query) {
    const snap = await query.count().get();
    return snap.data()?.count || 0;
  }

  async function getAdminDashboard() {
    ensureDb();

    const [
      activeTeachers,
      activeStudents,
      activeClasses,
      pendingReviews,
      reviewedLogs,
      recentResult,
    ] = await Promise.all([
      getCount(
        db
          .collection('users')
          .where('role', '==', 'teacher')
          .where('isActive', '==', true)
      ),
      getCount(db.collection('students').where('isActive', '==', true)),
      getCount(db.collection('classes').where('isActive', '==', true)),
      getCount(db.collection('dailyLogs').where('status', '==', 'submitted')),
      getCount(db.collection('dailyLogs').where('status', '==', 'reviewed')),
      logsSvc.listAdminLogs({ page: 1, pageSize: 5 }),
    ]);

    return {
      summary: {
        activeTeachers,
        activeStudents,
        activeClasses,
        pendingReviews,
        reviewedLogs,
      },
      recentLogs: recentResult?.logs || [],
    };
  }

  async function getTeacherDashboard({ teacherUid }) {
    ensureDb();
    if (!teacherUid) {
      throw new ServiceError('Authenticated teacher UID is required', 401);
    }

    const [
      assignedClassesList,
      myStudents,
      draftLogs,
      submittedLogs,
      reviewedLogs,
      recentResult,
    ] = await Promise.all([
      classesSvc.listTeacherAssignedClasses(teacherUid),
      studentsSvc.listTeacherStudents({ teacherUid }),
      getCount(
        db
          .collection('dailyLogs')
          .where('teacherUid', '==', teacherUid)
          .where('status', '==', 'draft')
      ),
      getCount(
        db
          .collection('dailyLogs')
          .where('teacherUid', '==', teacherUid)
          .where('status', '==', 'submitted')
      ),
      getCount(
        db
          .collection('dailyLogs')
          .where('teacherUid', '==', teacherUid)
          .where('status', '==', 'reviewed')
      ),
      logsSvc.listTeacherLogs({ teacherUid, page: 1, pageSize: 5 }),
    ]);

    return {
      summary: {
        assignedClasses: assignedClassesList.length,
        activeStudents: myStudents.length,
        draftLogs,
        submittedLogs,
        reviewedLogs,
      },
      assignedClassesList,
      recentLogs: recentResult?.logs || [],
    };
  }

  return {
    getAdminDashboard,
    getTeacherDashboard,
  };
}

const dashboardService = createDashboardService({ db: adminDb });
export default dashboardService;
