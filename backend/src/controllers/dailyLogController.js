import dailyLogService from '../services/dailyLogService.js';

export function createDailyLogController(service = dailyLogService) {
  async function getMyLogs(req, res, next) {
    try {
      const { classId, logDate, status, page, pageSize } = req.query;
      const result = await service.listTeacherLogs({
        teacherUid: req.user?.uid,
        classId,
        logDate,
        status,
        page,
        pageSize,
      });
      return res.status(200).json({
        status: 'ok',
        ...result,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getMyLogById(req, res, next) {
    try {
      const { logId } = req.params;
      const log = await service.getTeacherLogById({
        teacherUid: req.user?.uid,
        logId,
      });
      return res.status(200).json({
        status: 'ok',
        log,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function createLog(req, res, next) {
    try {
      const {
        classId,
        logDate,
        topicsTaught,
        activities,
        homework,
        notes,
        status,
        attendance,
        observations,
      } = req.body || {};

      const log = await service.createDailyLog({
        teacherUid: req.user?.uid,
        classId,
        logDate,
        topicsTaught,
        activities,
        homework,
        notes,
        status,
        attendance,
        observations,
      });

      return res.status(201).json({
        status: 'ok',
        log,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function updateLog(req, res, next) {
    try {
      const { logId } = req.params;
      const {
        topicsTaught,
        activities,
        homework,
        notes,
        status,
        attendance,
        observations,
      } = req.body || {};

      const log = await service.updateDailyLog({
        teacherUid: req.user?.uid,
        logId,
        topicsTaught,
        activities,
        homework,
        notes,
        status,
        attendance,
        observations,
      });

      return res.status(200).json({
        status: 'ok',
        log,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function submitLog(req, res, next) {
    try {
      const { logId } = req.params;
      const log = await service.submitDailyLog({
        teacherUid: req.user?.uid,
        logId,
      });

      return res.status(200).json({
        status: 'ok',
        log,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getAdminLogs(req, res, next) {
    try {
      const { teacherUid, classId, logDate, status, page, pageSize } = req.query;
      const result = await service.listAdminLogs({
        teacherUid,
        classId,
        logDate,
        status,
        page,
        pageSize,
      });
      return res.status(200).json({
        status: 'ok',
        ...result,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getAdminLogById(req, res, next) {
    try {
      const { logId } = req.params;
      const log = await service.getAdminLogById({ logId });
      return res.status(200).json({
        status: 'ok',
        log,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function reviewLog(req, res, next) {
    try {
      const { logId } = req.params;
      const log = await service.reviewDailyLog({
        adminUid: req.user?.uid,
        logId,
      });
      return res.status(200).json({
        status: 'ok',
        log,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function reopenLog(req, res, next) {
    try {
      const { logId } = req.params;
      const { reason } = req.body || {};
      const log = await service.reopenDailyLog({
        adminUid: req.user?.uid,
        logId,
        reason,
      });
      return res.status(200).json({
        status: 'ok',
        log,
      });
    } catch (err) {
      return next(err);
    }
  }

  return {
    getMyLogs,
    getMyLogById,
    createLog,
    updateLog,
    submitLog,
    getAdminLogs,
    getAdminLogById,
    reviewLog,
    reopenLog,
  };
}

const defaultController = createDailyLogController();
export const {
  getMyLogs,
  getMyLogById,
  createLog,
  updateLog,
  submitLog,
  getAdminLogs,
  getAdminLogById,
  reviewLog,
  reopenLog,
} = defaultController;
