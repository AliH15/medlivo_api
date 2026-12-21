import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { getAuthenticatedUser } from '../../lib/auth.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required to view your appointments',
      });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('appointments')
      .select(
        'id, appointment_code, doctor_id, doctor_name, specialty, clinic_address, consultation_fee_pkr, patient_name, appointment_date, appointment_time, status, notes, created_at'
      )
      .eq('patient_id', authUser.id)
      .order('appointment_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(500).json({
        success: false,
        error: 'Failed to load your appointments',
      });
    }

    return res.status(200).json({
      success: true,
      data: data ?? [],
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({ success: false, error: message });
  }
}
