import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { requireRole } from '../../lib/auth.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const authUser = await requireRole(req, res, ['doctor', 'admin']);
    if (!authUser) return;

    const supabase = getSupabaseAdmin();

    const { data: doctor, error: docError } = await supabase
      .from('doctors')
      .select('*')
      .eq('user_id', authUser.id)
      .maybeSingle();

    if (docError) {
      return res.status(500).json({
        success: false,
        error: 'Failed to load doctor profile',
      });
    }

    if (!doctor) {
      return res.status(404).json({
        success: false,
        error: 'No doctor profile is linked to this account yet',
      });
    }

    const [availabilityRes, appointmentsRes] = await Promise.all([
      supabase
        .from('availability')
        .select('*')
        .eq('doctor_id', doctor.id)
        .order('available_date', { ascending: true }),
      supabase
        .from('appointments')
        .select('*')
        .eq('doctor_id', doctor.id)
        .order('appointment_date', { ascending: true })
        .order('appointment_time', { ascending: true }),
    ]);

    if (availabilityRes.error || appointmentsRes.error) {
      return res.status(500).json({
        success: false,
        error: 'Failed to load doctor schedule and appointments',
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        doctor,
        availability: availabilityRes.data ?? [],
        appointments: appointmentsRes.data ?? [],
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({ success: false, error: message });
  }
}
