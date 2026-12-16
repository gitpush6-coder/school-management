export function getHealth(req, res) {
  res.status(200).json({
    status: 'ok',
    message: 'Teacher Productivity Suite API is running',
    timestamp: new Date().toISOString(),
  });
}
