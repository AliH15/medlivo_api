import { z } from 'zod';
import { parseJsonBody, type ApiRequest, type ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { requireRole } from '../../lib/auth.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

const doctorCreateSchema = z.object({
  fullName: z.string().trim().min(3, 'Doctor full name is required'),
  specialty: z.string().trim().min(2, 'Specialty is required'),
  qualification: z.string().trim().min(2, 'Qualification is required'),
  experienceYears: z.number().int().min(0).max(70),
  consultationFeePkr: z.number().int().min(0),
  clinicName: z.string().trim().min(2, 'Clinic name is required'),
  clinicAddress: z.string().trim().min(2, 'Clinic address is required'),
  city: z.string().trim().min(2, 'City is required'),
  about: z.string().trim().optional(),
  imageUrl: z.string().trim().url().optional().or(z.literal('')),
});

const doctorUpdateSchema = doctorCreateSchema.partial().extend({
  id: z.string().trim().min(1, 'Doctor ID is required'),
});

const doctorDeleteSchema = z.object({
  id: z.string().trim().min(1, 'Doctor ID is required'),
});

function slugifyDoctorId(fullName: string): string {
  const base = fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'doctor'}-${suffix}`;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  try {
    const admin = await requireRole(req, res, ['admin']);
    if (!admin) return;

    const supabase = getSupabaseAdmin();
    const body = parseJsonBody(req.body);

    if (req.method === 'POST') {
      const parsed = doctorCreateSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message ?? 'Invalid doctor data',
        });
      }

      const d = parsed.data;
      const { data: created, error } = await supabase
        .from('doctors')
        .insert({
          id: slugifyDoctorId(d.fullName),
          full_name: d.fullName,
          specialty: d.specialty,
          qualification: d.qualification,
          experience_years: d.experienceYears,
          consultation_fee_pkr: d.consultationFeePkr,
          clinic_name: d.clinicName,
          clinic_address: d.clinicAddress,
          city: d.city,
          about: d.about ?? '',
          image_url: d.imageUrl || null,
        })
        .select()
        .single();

      if (error) {
        return res.status(500).json({
          success: false,
          error: 'Failed to create doctor',
        });
      }

      return res.status(201).json({ success: true, data: created });
    }

    if (req.method === 'PATCH') {
      const parsed = doctorUpdateSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message ?? 'Invalid update payload',
        });
      }

      const d = parsed.data;
      const updates: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (d.fullName !== undefined) updates.full_name = d.fullName;
      if (d.specialty !== undefined) updates.specialty = d.specialty;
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

      const { data: updated, error } = await supabase
        .from('doctors')
        .update(updates)
        .eq('id', d.id)
        .select()
        .single();

      if (error) {
        return res.status(500).json({
          success: false,
          error: 'Failed to update doctor',
        });
      }

      return res.status(200).json({ success: true, data: updated });
    }

    if (req.method === 'DELETE') {
      const parsed = doctorDeleteSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: 'Doctor ID is required',
        });
      }

      const { error } = await supabase
        .from('doctors')
        .delete()
        .eq('id', parsed.data.id);

      if (error) {
        return res.status(500).json({
          success: false,
          error: 'Failed to delete doctor',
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
