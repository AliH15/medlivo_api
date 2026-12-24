import { z } from 'zod';
import { parseJsonBody, type ApiRequest, type ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { requireRole } from '../../lib/auth.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

const updatePatientSchema = z.object({
  id: z.string().uuid('Valid patient ID is required'),
  fullName: z.string().trim().min(2).optional(),
  phone: z.string().trim().max(20).optional(),
  city: z.string().trim().min(2).optional(),
});

const deletePatientSchema = z.object({
  id: z.string().uuid('Valid patient ID is required'),
});

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  try {
    const admin = await requireRole(req, res, ['admin']);
    if (!admin) return;

    const supabase = getSupabaseAdmin();
    const body = parseJsonBody(req.body);

    if (req.method === 'PATCH') {
      const parsed = updatePatientSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message ?? 'Invalid patient update',
        });
      }

      const d = parsed.data;
      const updates: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (d.fullName !== undefined) updates.full_name = d.fullName;
      if (d.phone !== undefined) updates.phone = d.phone;
      if (d.city !== undefined) updates.city = d.city;

      const { data: updated, error } = await supabase
        .from('users')
        .update(updates)
        .eq('id', d.id)
        .eq('role', 'patient')
        .select('id, full_name, email, phone, city, role, created_at')
        .single();

      if (error || !updated) {
        return res.status(404).json({
          success: false,
          error: 'Patient not found or could not be updated',
        });
      }

      return res.status(200).json({ success: true, data: updated });
    }

    if (req.method === 'DELETE') {
      const parsed = deletePatientSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: 'Valid patient ID is required',
        });
      }

      if (parsed.data.id === admin.id) {
        return res.status(400).json({
          success: false,
          error: 'Cannot delete your own admin account',
        });
      }

      const { error } = await supabase.auth.admin.deleteUser(parsed.data.id);
      if (error) {
        return res.status(500).json({
          success: false,
          error: 'Failed to remove patient account',
        });
      }

      return res.status(200).json({ success: true, data: { id: parsed.data.id } });
    }

    return res.status(405).json({ success: false, error: 'Method not allowed' });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({ success: false, error: message });
  }
}
