import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import overviewHandler from '../../handlers/admin/overview.js';
import doctorsHandler from '../../handlers/admin/doctors.js';
import appointmentsHandler from '../../handlers/admin/appointments.js';
import patientsHandler from '../../handlers/admin/patients.js';

const ACTION_MAP: Record<string, (req: ApiRequest, res: ApiResponse) => unknown> = {
  overview: overviewHandler,
  doctors: doctorsHandler,
  appointments: appointmentsHandler,
  patients: patientsHandler,
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  const action = Array.isArray(req.query.action)
    ? req.query.action[0]
    : req.query.action;

  const target = action ? ACTION_MAP[action] : undefined;
  if (!target) {
    return res.status(404).json({ success: false, error: 'Admin endpoint not found' });
  }

  return target(req, res);
}
