import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ApiRequest extends IncomingMessage {
  query: Record<string, string | string[] | undefined>;
  cookies: Record<string, string | undefined>;
  body: unknown;
}

export interface ApiResponse extends ServerResponse {
  status(statusCode: number): ApiResponse;
  json(jsonBody: unknown): ApiResponse;
  send(body: unknown): ApiResponse;
}

export function parseJsonBody(body: unknown): unknown {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  return body;
}
