import { z } from 'zod';
import { parseJsonBody, type ApiRequest, type ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { requireRole } from '../../lib/auth.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(3).optional(),
  qualification: z.string().trim().min(2).optional(),
  experienceYears: z.number().int().min(0).max(70).optional(),
  consultationFeePkr: z.number().int().min(0).optional(),
  clinicName: z.string().trim().min(2).optional(),
  clinicAddress: z.string().trim().min(2).optional(),
  city: z.string().trim().min(2).optional(),
  about: z.string().trim().max(1500).optional(),
  imageUrl: z.string().trim().url('Enter a valid image URL').optional().or(z.literal('')),
});

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'PATCH') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const authUser = await requireRole(req, res, ['doctor', 'admin']);
    if (!authUser) return;

    const parsed = profileUpdateSchema.safeParse(parseJsonBody(req.body));
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message ?? 'Invalid profile data',
      });
    }

    const d = parsed.data;
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (d.fullName !== undefined) updates.full_name = d.fullName;
    if (d.qualification !== undefined) updates.qualification = d.qualification;
    if (d.experienceYears !== undefined) updates.experience_years = d.experienceYears;
    if (d.consultationFeePkr !== undefined) {
      updates.consultation_fee_pkr = d.consultationFeePkr;
    }
    if (d.clinicName !== undefined) updates.clinic_name = d.clinicName;
    if (d.clinicAddress !== undefined) updates.clinic_address = d.clinicAddress;
    if (d.city !== undefined) updates.city = d.city;
    if (d.about !== undefined) updates.about = d.about;
    if (d.imageUrl !== undefined) updates.image_url = d.imageUrl || null;

    const supabase = getSupabaseAdmin();
    const { data: updated, error } = await supabase
      .from('doctors')
      .update(updates)
      .eq('user_id', authUser.id)
      .select()
      .single();

    if (error || !updated) {
      return res.status(404).json({
        success: false,
        error: 'Doctor profile not found for this account',
      });
    }

    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({ success: false, error: message });
  }
}
