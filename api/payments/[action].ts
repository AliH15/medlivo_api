import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import createCheckoutHandler from '../../handlers/payments/create-checkout.js';
import webhookHandler from '../../handlers/payments/webhook.js';

const ACTION_MAP: Record<string, (req: ApiRequest, res: ApiResponse) => unknown> = {
  'create-checkout': createCheckoutHandler,
  webhook: webhookHandler,
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  const action = Array.isArray(req.query.action)
    ? req.query.action[0]
    : req.query.action;

  const target = action ? ACTION_MAP[action] : undefined;
  if (!target) {
    return res.status(404).json({ success: false, error: 'Payment endpoint not found' });
  }

  return target(req, res);
}
