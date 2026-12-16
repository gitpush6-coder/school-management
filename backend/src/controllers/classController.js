import classService from '../services/classService.js';

export function createClassController(service = classService) {
  async function getClasses(req, res, next) {
    try {
      const classes = await service.listClasses();
      return res.status(200).json({ status: 'ok', classes });
    } catch (err) {
      return next(err);
    }
  }

  async function createClass(req, res, next) {
    try {
      const { name, section, academicYear } = req.body || {};
      const created = await service.createClass({
        name,
        section,
        academicYear,
        createdByUid: req.user?.uid,
      });
      return res.status(201).json({ status: 'ok', classItem: created });
    } catch (err) {
      return next(err);
    }
  }

  async function updateClass(req, res, next) {
    try {
      const { classId } = req.params;
      const { name, section, academicYear } = req.body || {};
      const updated = await service.updateClass({
        classId,
        name,
        section,
        academicYear,
      });
      return res.status(200).json({ status: 'ok', classItem: updated });
    } catch (err) {
      return next(err);
    }
  }

  async function updateClassStatus(req, res, next) {
    try {
      const { classId } = req.params;
      const { isActive } = req.body || {};
      const updated = await service.updateClassStatus({
        classId,
        isActive,
      });
      return res.status(200).json({ status: 'ok', classItem: updated });
    } catch (err) {
      return next(err);
    }
  }

  async function getClassAssignments(req, res, next) {
    try {
      const { classId } = req.params;
      const assignments = await service.listClassAssignments(classId);
      return res.status(200).json({ status: 'ok', assignments });
    } catch (err) {
      return next(err);
    }
  }

  async function assignTeacher(req, res, next) {
    try {
      const { classId } = req.params;
      const { teacherUid, isClassTeacher } = req.body || {};
      const assignment = await service.assignTeacherToClass({
        classId,
        teacherUid,
        isClassTeacher,
        assignedByUid: req.user?.uid,
      });
      return res.status(201).json({ status: 'ok', assignment });
    } catch (err) {
      return next(err);
    }
  }

  async function updateAssignment(req, res, next) {
    try {
      const { classId, teacherUid } = req.params;
      const { isActive, isClassTeacher } = req.body || {};
      const assignment = await service.updateClassAssignment({
        classId,
        teacherUid,
        isActive,
        isClassTeacher,
      });
      return res.status(200).json({ status: 'ok', assignment });
    } catch (err) {
      return next(err);
    }
  }

  async function getMyAssignedClasses(req, res, next) {
    try {
      const classes = await service.listTeacherAssignedClasses(req.user?.uid);
      return res.status(200).json({ status: 'ok', classes });
    } catch (err) {
      return next(err);
    }
  }

  return {
    getClasses,
    createClass,
    updateClass,
    updateClassStatus,
    getClassAssignments,
    assignTeacher,
    updateAssignment,
    getMyAssignedClasses,
  };
}

const defaultController = createClassController();
export const {
  getClasses,
  createClass,
  updateClass,
  updateClassStatus,
  getClassAssignments,
  assignTeacher,
  updateAssignment,
  getMyAssignedClasses,
} = defaultController;
