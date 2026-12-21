import test from 'node:test';
import assert from 'node:assert/strict';
import healthHandler from '../api/health.js';
import bookHandler from '../handlers/appointments/book.js';
import statusHandler from '../handlers/appointments/status.js';
import myAppointmentsHandler from '../handlers/appointments/my.js';
import cancelHandler from '../handlers/appointments/cancel.js';
import adminOverviewHandler from '../handlers/admin/overview.js';
import doctorDashboardHandler from '../handlers/doctors/dashboard.js';
import sendEmailHandler from '../api/send-email.js';
import type { ApiRequest, ApiResponse } from '../lib/http.js';

function createMockReq(options: {
  method?: string;
  body?: unknown;
  query?: Record<string, string>;
  headers?: Record<string, string>;
}): ApiRequest {
  return {
    method: options.method ?? 'GET',
    body: options.body ?? {},
    query: options.query ?? {},
    cookies: {},
    headers: options.headers ?? {},
  } as unknown as ApiRequest;
}

function createMockRes() {
  let statusCode = 200;
  let jsonBody: unknown = null;
  const headers: Record<string, string> = {};

  const res = {
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      jsonBody = payload;
      return res;
    },
    send(payload: unknown) {
      jsonBody = payload;
      return res;
    },
    end() {
      return res;
    },
  } as unknown as ApiResponse;

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => jsonBody as { success: boolean; error?: string; data?: Record<string, unknown> },
    getHeaders: () => headers,
  };
}

test('GET /api/health returns 200 ok', () => {
  const req = createMockReq({ method: 'GET' });
  const mock = createMockRes();

  healthHandler(req, mock.res);

  assert.equal(mock.getStatus(), 200);
  assert.equal(mock.getBody().success, true);
  assert.equal(mock.getBody().data?.service, 'medlivo-backend');
});

test('POST /api/health returns 405 Method Not Allowed', () => {
  const req = createMockReq({ method: 'POST' });
  const mock = createMockRes();

  healthHandler(req, mock.res);

  assert.equal(mock.getStatus(), 405);
  assert.equal(mock.getBody().success, false);
});

test('POST /api/appointments/book rejects invalid Pakistani phone number', async () => {
  const req = createMockReq({
    method: 'POST',
    body: {
      doctorId: 'dr-ayesha-khan',
      doctorName: 'Dr. Ayesha Khan',
      specialty: 'Cardiology',
      clinicAddress: 'F-8 Markaz, Islamabad',
      consultationFeePkr: 3500,
      appointmentDate: '2099-01-15',
      appointmentTime: '10:00 AM',
      patientName: 'Ali Hassan',
      patientPhone: '12345',
      patientEmail: 'ali@example.com',
    },
  });
  const mock = createMockRes();

  await bookHandler(req, mock.res);

  assert.equal(mock.getStatus(), 400);
  assert.equal(mock.getBody().success, false);
  assert.match(mock.getBody().error ?? '', /Pakistani mobile number/i);
});

test('POST /api/appointments/book rejects past appointment date', async () => {
  const req = createMockReq({
    method: 'POST',
    body: {
      doctorId: 'dr-ayesha-khan',
      doctorName: 'Dr. Ayesha Khan',
      specialty: 'Cardiology',
      clinicAddress: 'F-8 Markaz, Islamabad',
      consultationFeePkr: 3500,
      appointmentDate: '2020-01-10',
      appointmentTime: '10:00 AM',
      patientName: 'Ali Hassan',
      patientPhone: '03001234567',
      patientEmail: 'ali@example.com',
    },
  });
  const mock = createMockRes();

  await bookHandler(req, mock.res);

  assert.equal(mock.getStatus(), 400);
  assert.match(mock.getBody().error ?? '', /past/i);
});

test('GET /api/appointments/status rejects short/missing appointment code', async () => {
  const req = createMockReq({ method: 'GET', query: { code: '12' } });
  const mock = createMockRes();

  await statusHandler(req, mock.res);

  assert.equal(mock.getStatus(), 400);
  assert.equal(mock.getBody().success, false);
});

test('Protected endpoints reject unauthenticated requests with 401', async () => {
  const endpoints = [
    { name: 'GET /api/appointments/my', fn: myAppointmentsHandler, method: 'GET' },
    { name: 'PATCH /api/appointments/cancel', fn: cancelHandler, method: 'PATCH' },
    { name: 'GET /api/admin/overview', fn: adminOverviewHandler, method: 'GET' },
    { name: 'GET /api/doctors/dashboard', fn: doctorDashboardHandler, method: 'GET' },
    { name: 'POST /api/send-email', fn: sendEmailHandler, method: 'POST' },
  ];

  for (const endpoint of endpoints) {
    const req = createMockReq({ method: endpoint.method });
    const mock = createMockRes();
    await endpoint.fn(req, mock.res);
    assert.equal(
      mock.getStatus(),
      401,
      `${endpoint.name} should return 401 without Bearer token`
    );
  }
});
