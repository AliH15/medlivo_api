import http from 'node:http';
import type { ApiRequest, ApiResponse } from './lib/http.js';

import healthHandler from './api/health.js';
import sendEmailHandler from './api/send-email.js';
import bookHandler from './handlers/appointments/book.js';
import bookedSlotsHandler from './handlers/appointments/booked-slots.js';
import statusHandler from './handlers/appointments/status.js';
import myAppointmentsHandler from './handlers/appointments/my.js';
import cancelHandler from './handlers/appointments/cancel.js';
import doctorsListHandler from './handlers/doctors/list.js';
import doctorsDetailHandler from './handlers/doctors/detail.js';
import doctorsReviewsHandler from './handlers/doctors/reviews.js';
import doctorsDashboardHandler from './handlers/doctors/dashboard.js';
import doctorsProfileHandler from './handlers/doctors/profile.js';
import doctorsAvailabilityHandler from './handlers/doctors/availability.js';
import doctorsAppointmentStatusHandler from './handlers/doctors/appointment-status.js';
import doctorsRegisterHandler from './handlers/doctors/register.js';
import adminOverviewHandler from './handlers/admin/overview.js';
import adminDoctorsHandler from './handlers/admin/doctors.js';
import adminAppointmentsHandler from './handlers/admin/appointments.js';
import adminPatientsHandler from './handlers/admin/patients.js';
import createCheckoutHandler from './handlers/payments/create-checkout.js';
import stripeWebhookHandler from './handlers/payments/webhook.js';

type RouteHandler = (req: ApiRequest, res: ApiResponse) => unknown | Promise<unknown>;

const ROUTES: Record<string, RouteHandler> = {
  '/api/health': healthHandler,
  '/api/send-email': sendEmailHandler,
  '/api/appointments/book': bookHandler,
  '/api/appointments/booked-slots': bookedSlotsHandler,
  '/api/appointments/status': statusHandler,
  '/api/appointments/my': myAppointmentsHandler,
  '/api/appointments/cancel': cancelHandler,
  '/api/doctors/list': doctorsListHandler,
  '/api/doctors/detail': doctorsDetailHandler,
  '/api/doctors/reviews': doctorsReviewsHandler,
  '/api/doctors/dashboard': doctorsDashboardHandler,
  '/api/doctors/profile': doctorsProfileHandler,
  '/api/doctors/availability': doctorsAvailabilityHandler,
  '/api/doctors/appointment-status': doctorsAppointmentStatusHandler,
  '/api/doctors/register': doctorsRegisterHandler,
  '/api/admin/overview': adminOverviewHandler,
  '/api/admin/doctors': adminDoctorsHandler,
  '/api/admin/appointments': adminAppointmentsHandler,
  '/api/admin/patients': adminPatientsHandler,
  '/api/payments/create-checkout': createCheckoutHandler,
  '/api/payments/webhook': stripeWebhookHandler,
};

function readRawBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const PORT = Number(process.env.PORT ?? 3000);

const server = http.createServer(async (nodeReq, nodeRes) => {
  const url = new URL(nodeReq.url ?? '/', `http://localhost:${PORT}`);
  const handler = ROUTES[url.pathname];

  const apiRes = nodeRes as ApiResponse;
  apiRes.status = (statusCode: number) => {
    nodeRes.statusCode = statusCode;
    return apiRes;
  };
  apiRes.json = (jsonBody: unknown) => {
    if (!nodeRes.hasHeader('Content-Type')) {
      nodeRes.setHeader('Content-Type', 'application/json');
    }
    nodeRes.end(JSON.stringify(jsonBody));
    return apiRes;
  };
  apiRes.send = (body: unknown) => {
    if (typeof body === 'object' && body !== null) {
      return apiRes.json(body);
    }
    nodeRes.end(String(body ?? ''));
    return apiRes;
  };

  if (!handler) {
    apiRes.status(404).json({ success: false, error: `Route not found: ${url.pathname}` });
    return;
  }

  const query: Record<string, string | string[] | undefined> = {};
  url.searchParams.forEach((value, key) => {
    query[key] = value;
  });

  let parsedBody: unknown = {};
  if (nodeReq.method && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(nodeReq.method)) {
    const raw = await readRawBody(nodeReq);
    if (raw) {
      try {
        parsedBody = JSON.parse(raw);
      } catch {
        parsedBody = raw;
      }
    }
  }

  const apiReq = nodeReq as ApiRequest;
  apiReq.query = query;
  apiReq.cookies = {};
  apiReq.body = parsedBody;

  try {
    await handler(apiReq, apiRes);
  } catch (err) {
    if (!nodeRes.headersSent) {
      apiRes.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Internal server error',
      });
    }
  }
});

server.listen(PORT, () => {
  console.log(`Medlivo backend local dev server running at http://localhost:${PORT}`);
});
