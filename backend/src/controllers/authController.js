export function getMe(req, res) {
  res.status(200).json({
    status: 'ok',
    user: {
      uid: req.user.uid,
      email: req.user.email,
      displayName: req.user.displayName,
      role: req.user.role,
      isActive: req.user.isActive,
    },
  });
}
