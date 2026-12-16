import substituteService from '../services/substituteService.js';

export function createSubstituteController(service = substituteService) {
  async function createAbsence(req, res, next) {
    try {
      const { teacherUid, absenceDate, absenceType, slotIds, reason } =
        req.body || {};
      const absence = await service.createAbsence(
        { teacherUid, absenceDate, absenceType, slotIds, reason },
        req.user?.uid
      );
      return res.status(201).json({
        status: 'ok',
        absence,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function listAbsences(req, res, next) {
    try {
      const { date, teacherUid, status } = req.query;
      const absences = await service.listAbsences({ date, teacherUid, status });
      return res.status(200).json({
        status: 'ok',
        absences,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getAbsenceById(req, res, next) {
    try {
      const { absenceId } = req.params;
      const details = await service.getAbsenceById(absenceId);
      return res.status(200).json({
        status: 'ok',
        ...details,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function cancelAbsence(req, res, next) {
    try {
      const { absenceId } = req.params;
      const result = await service.cancelAbsence(absenceId, req.user?.uid);
      return res.status(200).json({
        status: 'ok',
        ...result,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getSubstituteSuggestions(req, res, next) {
    try {
      const { absenceId } = req.params;
      const suggestions = await service.getSubstituteSuggestions(absenceId);
      return res.status(200).json({
        status: 'ok',
        suggestions,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function listSubstitutes(req, res, next) {
    try {
      const { date, absenceId, substituteTeacherUid, status } = req.query;
      const substitutes = await service.listSubstitutes({
        date,
        absenceId,
        substituteTeacherUid,
        status,
      });
      return res.status(200).json({
        status: 'ok',
        substitutes,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function confirmSubstitute(req, res, next) {
    try {
      const { absenceId, slotId, substituteTeacherUid } = req.body || {};
      const substitute = await service.confirmSubstitute(
        { absenceId, slotId, substituteTeacherUid },
        req.user?.uid
      );
      return res.status(201).json({
        status: 'ok',
        substitute,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function cancelSubstitute(req, res, next) {
    try {
      const { subId } = req.params;
      const substitute = await service.cancelSubstitute(subId, req.user?.uid);
      return res.status(200).json({
        status: 'ok',
        substitute,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getMySubstitutes(req, res, next) {
    try {
      const { date } = req.query;
      const data = await service.getTeacherSubstitutes(req.user?.uid, { date });
      return res.status(200).json({
        status: 'ok',
        ...data,
      });
    } catch (err) {
      return next(err);
    }
  }

  return {
    createAbsence,
    listAbsences,
    getAbsenceById,
    cancelAbsence,
    getSubstituteSuggestions,
    listSubstitutes,
    confirmSubstitute,
    cancelSubstitute,
    getMySubstitutes,
  };
}

const substituteController = createSubstituteController();
export default substituteController;
