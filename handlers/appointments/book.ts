import { z } from 'zod';
import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { getAuthenticatedUser } from '../../lib/auth.js';
import {
  buildBookingConfirmationHtml,
  sendBrevoEmail,
} from '../../lib/email.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

const bookingSchema = z.object({
  doctorId: z.string().trim().min(1, 'Doctor selection is required'),
  doctorName: z.string().trim().min(1, 'Doctor name is required'),
  specialty: z.string().trim().min(1, 'Specialty is required'),
  clinicAddress: z.string().trim().min(1, 'Clinic address is required'),
  consultationFeePkr: z.number().int().nonnegative(),
  appointmentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Appointment date must be in YYYY-MM-DD format'),
  appointmentTime: z.string().trim().min(1, 'Appointment time slot is required'),
  patientName: z
    .string()
    .trim()
    .min(2, 'Patient full name must be at least 2 characters')
    .max(100, 'Patient name is too long'),
  patientPhone: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s-]/g, ''))
    .refine(
      (val) => /^(?:\+92|0)3\d{9}$/.test(val),
      'Enter a valid Pakistani mobile number (e.g. 03001234567 or +923001234567)'
    ),
  patientEmail: z.string().trim().email('Enter a valid email address'),
  notes: z.string().trim().max(500, 'Notes cannot exceed 500 characters').optional(),
  patientId: z.string().uuid().optional(),
});

function parseBody(body: unknown): unknown {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  return body;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const parsed = bookingSchema.safeParse(parseBody(req.body));
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return res.status(400).json({
      success: false,
      error: firstIssue?.message ?? 'Invalid booking details',
    });
  }

  const data = parsed.data;
  const todayIso = new Date().toISOString().slice(0, 10);
  if (data.appointmentDate < todayIso) {
    return res.status(400).json({
      success: false,
      error: 'Cannot book an appointment in the past',
    });
  }

  try {
    const supabase = getSupabaseAdmin();
    const authUser = await getAuthenticatedUser(req);

    const { data: created, error } = await supabase.rpc('book_appointment_atomic', {
      p_doctor_id: data.doctorId,
      p_doctor_name: data.doctorName,
      p_specialty: data.specialty,
      p_clinic_address: data.clinicAddress,
      p_consultation_fee_pkr: data.consultationFeePkr,
      p_patient_name: data.patientName,
      p_patient_phone: data.patientPhone,
      p_patient_email: data.patientEmail,
      p_appointment_date: data.appointmentDate,
      p_appointment_time: data.appointmentTime,
      p_notes: data.notes ?? null,
      p_patient_id: authUser?.id ?? null,
    });

    if (error) {
      const isConflict =
        error.code === '23505' ||
        error.message.includes('SLOT_ALREADY_BOOKED') ||
        error.message.toLowerCase().includes('duplicate');

      if (isConflict) {
        return res.status(409).json({
          success: false,
          error:
            'This time slot was just booked by another patient. Please select a different slot.',
        });
      }

      return res.status(500).json({
        success: false,
        error: 'Unable to complete booking at this time. Please try again.',
      });
    }

    // Best-effort email notification via Brevo (never blocks booking confirmation)
    await sendBrevoEmail({
      toEmail: data.patientEmail,
      toName: data.patientName,
      subject: `Medlivo Booking ${created.appointment_code} — ${data.doctorName}`,
      htmlContent: buildBookingConfirmationHtml({
        appointmentCode: created.appointment_code,
        patientName: data.patientName,
        doctorName: data.doctorName,
        specialty: data.specialty,
        clinicAddress: data.clinicAddress,
        appointmentDate: data.appointmentDate,
        appointmentTime: data.appointmentTime,
        feePkr: data.consultationFeePkr,
      }),
    });

    return res.status(201).json({
      success: true,
      data: created,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({
      success: false,
      error: message,
    });
  }
}
