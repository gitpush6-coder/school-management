import timetableService from '../services/timetableService.js';

export function createTimetableController(service = timetableService) {
  async function getSlots(req, res, next) {
    try {
      const { classId, teacherUid, dayOfWeek, isActive } = req.query;
      const slots = await service.listTimetableSlots({
        classId,
        teacherUid,
        dayOfWeek,
        isActive,
      });

      return res.status(200).json({
        status: 'ok',
        slots,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function createSlot(req, res, next) {
    try {
      const {
        classId,
        teacherUid,
        dayOfWeek,
        startTime,
        endTime,
        subject,
      } = req.body || {};

      const slot = await service.createTimetableSlot(
        { classId, teacherUid, dayOfWeek, startTime, endTime, subject },
        req.user?.uid
      );

      return res.status(201).json({
        status: 'ok',
        slot,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function updateSlot(req, res, next) {
    try {
      const { slotId } = req.params;
      const {
        classId,
        teacherUid,
        dayOfWeek,
        startTime,
        endTime,
        subject,
      } = req.body || {};

      const slot = await service.updateTimetableSlot(
        slotId,
        { classId, teacherUid, dayOfWeek, startTime, endTime, subject },
        req.user?.uid
      );

      return res.status(200).json({
        status: 'ok',
        slot,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function updateSlotStatus(req, res, next) {
    try {
      const { slotId } = req.params;
      const { isActive } = req.body || {};

      const slot = await service.updateTimetableSlotStatus(
        slotId,
        isActive,
        req.user?.uid
      );

      return res.status(200).json({
        status: 'ok',
        slot,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getMyTimetable(req, res, next) {
    try {
      const slots = await service.listTeacherTimetableSlots(req.user?.uid);
      return res.status(200).json({
        status: 'ok',
        slots,
      });
    } catch (err) {
      return next(err);
    }
  }

  return {
    getSlots,
    getMyTimetable,
    createSlot,
    updateSlot,
    updateSlotStatus,
  };
}

const timetableController = createTimetableController();
export default timetableController;
