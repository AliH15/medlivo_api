import { z } from 'zod';
import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

const statusQuerySchema = z.object({
  code: z
    .string()
    .trim()
    .min(5, 'Enter a valid appointment ID (e.g. MED-A1B2C3)')
    .max(30),
});

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const parsed = statusQuerySchema.safeParse({ code: req.query.code });
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid appointment ID',
    });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('appointments')
      .select(
        'id, appointment_code, doctor_id, doctor_name, specialty, clinic_address, consultation_fee_pkr, patient_name, appointment_date, appointment_time, status, created_at'
      )
      .eq('appointment_code', parsed.data.code.toUpperCase())
      .maybeSingle();

    if (error) {
      return res.status(500).json({
        success: false,
        error: 'Unable to fetch appointment status',
      });
    }

    if (!data) {
      return res.status(404).json({
        success: false,
        error: 'No appointment found with that ID',
      });
    }

    return res.status(200).json({
      success: true,
      data,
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
