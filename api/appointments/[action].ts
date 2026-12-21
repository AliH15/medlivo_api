import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import bookHandler from '../../handlers/appointments/book.js';
import bookedSlotsHandler from '../../handlers/appointments/booked-slots.js';
import statusHandler from '../../handlers/appointments/status.js';
import myHandler from '../../handlers/appointments/my.js';
import cancelHandler from '../../handlers/appointments/cancel.js';

const ACTION_MAP: Record<string, (req: ApiRequest, res: ApiResponse) => unknown> = {
  book: bookHandler,
  'booked-slots': bookedSlotsHandler,
  status: statusHandler,
  my: myHandler,
  cancel: cancelHandler,
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  const action = Array.isArray(req.query.action)
    ? req.query.action[0]
    : req.query.action;

  const target = action ? ACTION_MAP[action] : undefined;
  if (!target) {
    return res.status(404).json({ success: false, error: 'Appointment endpoint not found' });
  }

  return target(req, res);
}
