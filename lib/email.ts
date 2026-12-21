export interface SendEmailInput {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
}

export interface SendEmailResult {
  sent: boolean;
  skipped?: boolean;
  messageId?: string;
  error?: string;
}

export async function sendBrevoEmail(
  input: SendEmailInput
): Promise<SendEmailResult> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;

  if (!apiKey || !senderEmail) {
    return {
      sent: false,
      skipped: true,
      error: 'BREVO_API_KEY or BREVO_SENDER_EMAIL is not configured.',
    };
  }

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: {
          name: 'Medlivo Healthcare',
          email: senderEmail,
        },
        to: [
          {
            email: input.toEmail,
            name: input.toName || input.toEmail,
          },
        ],
        subject: input.subject,
        htmlContent: input.htmlContent,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      return {
        sent: false,
        error: `Brevo API error (${response.status}): ${text}`,
      };
    }

    const data = (await response.json()) as { messageId?: string };
    return {
      sent: true,
      messageId: data.messageId,
    };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : 'Network error sending email',
    };
  }
}

export function buildBookingConfirmationHtml(params: {
  appointmentCode: string;
  patientName: string;
  doctorName: string;
  specialty: string;
  clinicAddress: string;
  appointmentDate: string;
  appointmentTime: string;
  feePkr: number;
}): string {
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#0f172a;">
      <h2 style="color:#2563eb;margin-bottom:8px;">Medlivo Appointment Request Received</h2>
      <p>Dear ${params.patientName},</p>
      <p>Your appointment request has been recorded. Please keep your Appointment ID for tracking:</p>
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:16px;margin:16px 0;text-align:center;">
        <div style="font-size:12px;color:#1d4ed8;font-weight:600;text-transform:uppercase;">Appointment ID</div>
        <div style="font-size:24px;font-weight:800;color:#091124;margin-top:4px;">${params.appointmentCode}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr><td style="padding:6px 0;color:#64748b;">Doctor</td><td style="padding:6px 0;font-weight:600;">${params.doctorName} (${params.specialty})</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Date & Time</td><td style="padding:6px 0;font-weight:600;">${params.appointmentDate} at ${params.appointmentTime}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Clinic</td><td style="padding:6px 0;">${params.clinicAddress}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Consultation Fee</td><td style="padding:6px 0;font-weight:700;">PKR ${params.feePkr.toLocaleString()}</td></tr>
      </table>
      <p style="margin-top:20px;font-size:12px;color:#64748b;">Medlivo — Your Health, Just a Click Away.</p>
    </div>
  `;
}
