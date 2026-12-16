import settingsService from '../services/settingsService.js';

export function createSettingsController(service = settingsService) {
  async function getSettings(req, res, next) {
    try {
      const result = await service.getAdminSettings();
      return res.status(200).json({
        status: 'ok',
        ...result,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function updateSettings(req, res, next) {
    try {
      const settings = await service.updateAdminSettings(
        req.body || {},
        req.user?.uid
      );
      return res.status(200).json({
        status: 'ok',
        settings,
      });
    } catch (err) {
      return next(err);
    }
  }

  return {
    getSettings,
    updateSettings,
  };
}

const settingsController = createSettingsController();
export default settingsController;
