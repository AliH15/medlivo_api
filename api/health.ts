import type { ApiRequest, ApiResponse } from '../lib/http.js';
import { applyCors } from '../lib/cors.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) {
    return;
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  return res.status(200).json({
    success: true,
    data: {
      service: 'medlivo-backend',
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  });
}
