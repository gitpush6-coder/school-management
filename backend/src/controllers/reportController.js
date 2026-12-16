import reportService from '../services/reportService.js';

export function createReportController(service = reportService) {
  async function getMonthlyReport(req, res, next) {
    try {
      const { classId, studentId, month } = req.query;
      const report = await service.getTeacherMonthlyReport({
        teacherUid: req.user?.uid,
        classId,
        studentId,
        month,
      });
      return res.status(200).json({
        status: 'ok',
        report,
      });
    } catch (err) {
      return next(err);
    }
  }

  return {
    getMonthlyReport,
  };
}

const reportController = createReportController();
export default reportController;
