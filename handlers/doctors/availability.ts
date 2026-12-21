import { z } from 'zod';
import { parseJsonBody, type ApiRequest, type ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { requireRole } from '../../lib/auth.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

const upsertSchema = z.object({
  availableDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeSlots: z.array(z.string().trim().min(1)).min(1, 'Add at least one time slot'),
});

const deleteSchema = z.object({
  availableDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  try {
    const authUser = await requireRole(req, res, ['doctor', 'admin']);
    if (!authUser) return;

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

    const body = parseJsonBody(req.body);

    if (req.method === 'PUT') {
      const parsed = upsertSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message ?? 'Invalid availability payload',
        });
      }

      const uniqueSlots = Array.from(new Set(parsed.data.timeSlots));
      const { data: saved, error } = await supabase
        .from('availability')
        .upsert(
          {
            doctor_id: doctor.id,
            available_date: parsed.data.availableDate,
            time_slots: uniqueSlots,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'doctor_id,available_date' }
        )
        .select()
        .single();

      if (error) {
        return res.status(500).json({
          success: false,
          error: 'Failed to save availability schedule',
        });
      }

      return res.status(200).json({ success: true, data: saved });
    }

    if (req.method === 'DELETE') {
      const parsed = deleteSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: 'Valid availableDate is required',
        });
      }

      const { error } = await supabase
        .from('availability')
        .delete()
        .eq('doctor_id', doctor.id)
        .eq('available_date', parsed.data.availableDate);

      if (error) {
        return res.status(500).json({
          success: false,
          error: 'Failed to remove availability date',
        });
      }

      return res.status(200).json({
        success: true,
        data: { availableDate: parsed.data.availableDate },
      });
    }

    return res.status(405).json({ success: false, error: 'Method not allowed' });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({ success: false, error: message });
  }
}
