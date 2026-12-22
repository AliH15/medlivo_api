import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import listHandler from '../../handlers/doctors/list.js';
import detailHandler from '../../handlers/doctors/detail.js';
import reviewsHandler from '../../handlers/doctors/reviews.js';
import dashboardHandler from '../../handlers/doctors/dashboard.js';
import profileHandler from '../../handlers/doctors/profile.js';
import availabilityHandler from '../../handlers/doctors/availability.js';
import appointmentStatusHandler from '../../handlers/doctors/appointment-status.js';
import registerHandler from '../../handlers/doctors/register.js';

const ACTION_MAP: Record<string, (req: ApiRequest, res: ApiResponse) => unknown> = {
  list: listHandler,
  detail: detailHandler,
  reviews: reviewsHandler,
  dashboard: dashboardHandler,
  profile: profileHandler,
  availability: availabilityHandler,
  'appointment-status': appointmentStatusHandler,
  register: registerHandler,
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  const action = Array.isArray(req.query.action)
    ? req.query.action[0]
    : req.query.action;

  const target = action ? ACTION_MAP[action] : undefined;
  if (!target) {
    return res.status(404).json({ success: false, error: 'Doctor endpoint not found' });
  }

  return target(req, res);
}
