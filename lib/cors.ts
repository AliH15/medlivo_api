import type { ApiRequest, ApiResponse } from './http.js';

export function applyCors(req: ApiRequest, res: ApiResponse): boolean {
  const rawOrigin = process.env.FRONTEND_URL?.trim().replace(/\/+$/, '');
  const allowedOrigin = rawOrigin || '*';
  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }

  return false;
}
