import { z } from 'zod';
import { parseJsonBody, type ApiRequest, type ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { requireRole } from '../../lib/auth.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

const statusSchema = z.object({
  appointmentId: z.string().uuid('Valid appointment ID is required'),
  status: z.enum(['Confirmed', 'Cancelled', 'Completed']),
});

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'PATCH') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const authUser = await requireRole(req, res, ['doctor', 'admin']);
    if (!authUser) return;

    const parsed = statusSchema.safeParse(parseJsonBody(req.body));
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message ?? 'Invalid status request',
      });
    }

    const supabase = getSupabaseAdmin();
    const { data: doctor } = await supabase
      .from('doctors')
      .select('id')
      .eq('user_id', authUser.id)
      .maybeSingle();

    if (!doctor) {
      return res.status(404).json({
        success: false,
        error: 'Doctor profile not linked to this account',
      });
    }

    const { data: updated, error } = await supabase
      .from('appointments')
      .update({
        status: parsed.data.status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', parsed.data.appointmentId)
      .eq('doctor_id', doctor.id)
      .select()
      .single();

    if (error || !updated) {
      return res.status(404).json({
        success: false,
        error: 'Appointment not found for this doctor',
      });
    }

    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({ success: false, error: message });
  }
}
