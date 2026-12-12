/**
 * Sends a standardized success JSON response.
 *
 * @param {import('express').Response} res
 * @param {{ statusCode?: number, message: string, data?: unknown }} options
 */
export function sendSuccess(res, { statusCode = 200, message, data = undefined }) {
  const payload = {
    success: true,
    message,
  };

  if (data !== undefined) {
    payload.data = data;
  }

  return res.status(statusCode).json(payload);
}
