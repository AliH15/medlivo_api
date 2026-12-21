import { z } from 'zod';
import { parseJsonBody, type ApiRequest, type ApiResponse } from '../lib/http.js';
import { applyCors } from '../lib/cors.js';
import { getAuthenticatedUser } from '../lib/auth.js';
import { sendBrevoEmail } from '../lib/email.js';

const sendEmailSchema = z.object({
  toEmail: z.string().trim().email('Valid recipient email is required'),
  toName: z.string().trim().max(120).optional(),
  subject: z.string().trim().min(2, 'Subject is required').max(200),
  htmlContent: z.string().trim().min(5, 'Email body is required').max(20000),
});

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const authUser = await getAuthenticatedUser(req);
  if (!authUser) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required to send email notifications',
    });
  }

  const parsed = sendEmailSchema.safeParse(parseJsonBody(req.body));
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid email payload',
    });
  }

  const result = await sendBrevoEmail(parsed.data);
  if (result.skipped) {
    return res.status(503).json({
      success: false,
      error: result.error,
    });
  }

  if (!result.sent) {
    return res.status(502).json({
      success: false,
      error: result.error ?? 'Failed to send email via Brevo',
    });
  }

  return res.status(200).json({
    success: true,
    data: { messageId: result.messageId },
  });
}
