import { z } from 'zod';
import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { getAuthenticatedUser } from '../../lib/auth.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

const cancelSchema = z.object({
  appointmentId: z.string().uuid('Valid appointment ID is required'),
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

  if (req.method !== 'PATCH') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required to cancel an appointment',
      });
    }

    const parsed = cancelSchema.safeParse(parseBody(req.body));
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message ?? 'Invalid request',
      });
    }

    const supabase = getSupabaseAdmin();
    const { data: existing, error: fetchError } = await supabase
      .from('appointments')
      .select('id, patient_id, status')
      .eq('id', parsed.data.appointmentId)
      .maybeSingle();

    if (fetchError || !existing) {
      return res.status(404).json({
        success: false,
        error: 'Appointment not found',
      });
    }

    if (existing.patient_id !== authUser.id) {
      return res.status(403).json({
        success: false,
        error: 'You can only cancel your own appointments',
      });
    }

    if (existing.status !== 'Pending' && existing.status !== 'Confirmed') {
      return res.status(400).json({
        success: false,
        error: `Cannot cancel an appointment that is already ${existing.status}`,
      });
    }

    const { data: updated, error: updateError } = await supabase
      .from('appointments')
      .update({ status: 'Cancelled', updated_at: new Date().toISOString() })
      .eq('id', existing.id)
      .eq('patient_id', authUser.id)
      .select()
      .single();

    if (updateError) {
      return res.status(500).json({
        success: false,
        error: 'Failed to cancel appointment',
      });
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({ success: false, error: message });
  }
}
