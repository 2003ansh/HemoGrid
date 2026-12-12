export function sendSuccess(
  res,
  { statusCode = 200, message = 'Request completed successfully', data = {} } = {},
) {
  res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}
