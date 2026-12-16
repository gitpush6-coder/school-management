import studentService from '../services/studentService.js';

export function createStudentController(service = studentService) {
  async function getStudents(req, res, next) {
    try {
      const { page, pageSize, classId, status } = req.query;
      const result = await service.listStudents({
        page,
        pageSize,
        classId,
        status,
      });
      return res.status(200).json({
        status: 'ok',
        ...result,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function createStudent(req, res, next) {
    try {
      const { fullName, admissionNumber, classId, rollNumber } = req.body || {};
      const student = await service.createStudent({
        fullName,
        admissionNumber,
        classId,
        rollNumber,
        createdByUid: req.user?.uid,
      });
      return res.status(201).json({
        status: 'ok',
        student,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function updateStudent(req, res, next) {
    try {
      const { studentId } = req.params;
      const { fullName, admissionNumber, classId, rollNumber } = req.body || {};
      const student = await service.updateStudent({
        studentId,
        fullName,
        admissionNumber,
        classId,
        rollNumber,
      });
      return res.status(200).json({
        status: 'ok',
        student,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function updateStudentStatus(req, res, next) {
    try {
      const { studentId } = req.params;
      const { isActive } = req.body || {};
      const student = await service.updateStudentStatus({
        studentId,
        isActive,
      });
      return res.status(200).json({
        status: 'ok',
        student,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getMyStudents(req, res, next) {
    try {
      const { classId } = req.query;
      const students = await service.listTeacherStudents({
        teacherUid: req.user?.uid,
        classId,
      });
      return res.status(200).json({
        status: 'ok',
        students,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getMyClassStudents(req, res, next) {
    try {
      const { classId } = req.params;
      const students = await service.listTeacherStudents({
        teacherUid: req.user?.uid,
        classId,
      });
      return res.status(200).json({
        status: 'ok',
        students,
      });
    } catch (err) {
      return next(err);
    }
  }

  return {
    getStudents,
    createStudent,
    updateStudent,
    updateStudentStatus,
    getMyStudents,
    getMyClassStudents,
  };
}

const defaultController = createStudentController();
export const {
  getStudents,
  createStudent,
  updateStudent,
  updateStudentStatus,
  getMyStudents,
  getMyClassStudents,
} = defaultController;
