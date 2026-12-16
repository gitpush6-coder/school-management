import dashboardService from '../services/dashboardService.js';

export function createDashboardController(service = dashboardService) {
  async function getAdminDashboard(req, res, next) {
    try {
      const data = await service.getAdminDashboard();
      return res.status(200).json({
        status: 'ok',
        ...data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getTeacherDashboard(req, res, next) {
    try {
      const data = await service.getTeacherDashboard({
        teacherUid: req.user?.uid,
      });
      return res.status(200).json({
        status: 'ok',
        ...data,
      });
    } catch (err) {
      return next(err);
    }
  }

  return {
    getAdminDashboard,
    getTeacherDashboard,
  };
}

const defaultController = createDashboardController();
export const { getAdminDashboard, getTeacherDashboard } = defaultController;
