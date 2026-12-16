import teacherService from '../services/teacherService.js';

export function createTeacherController(service = teacherService) {
  async function getTeachers(req, res, next) {
    try {
      const teachers = await service.listTeachers();
      return res.status(200).json({
        status: 'ok',
        teachers,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function createTeacher(req, res, next) {
    try {
      const { displayName, email, password } = req.body || {};
      const teacher = await service.createTeacher({
        displayName,
        email,
        password,
        createdByUid: req.user?.uid,
      });

      return res.status(201).json({
        status: 'ok',
        teacher,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function updateTeacherStatus(req, res, next) {
    try {
      const { uid } = req.params;
      const { isActive } = req.body || {};

      const teacher = await service.updateTeacherStatus({
        targetUid: uid,
        isActive,
        requestingAdminUid: req.user?.uid,
      });

      return res.status(200).json({
        status: 'ok',
        teacher,
      });
    } catch (err) {
      return next(err);
    }
  }

  return {
    getTeachers,
    createTeacher,
    updateTeacherStatus,
  };
}

const defaultController = createTeacherController();
export const { getTeachers, createTeacher, updateTeacherStatus } =
  defaultController;
