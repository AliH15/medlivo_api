import { z } from 'zod';
import { parseJsonBody, type ApiRequest, type ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

const doctorRegisterSchema = z.object({
  fullName: z.string().trim().min(3, 'Doctor full name is required'),
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s-]/g, ''))
    .refine(
      (val) => /^(?:\+92|0)3\d{9}$/.test(val),
      'Enter a valid Pakistani mobile number (e.g. 03001234567)'
    ),
  specialty: z.string().trim().min(2, 'Specialty is required'),
  qualification: z.string().trim().min(2, 'Degree / qualification is required'),
  experienceYears: z.number().int().min(0).max(70),
  consultationFeePkr: z.number().int().min(0),
  clinicName: z.string().trim().min(2, 'Clinic name is required'),
  clinicAddress: z.string().trim().min(2, 'Clinic address is required'),
  city: z.string().trim().min(2, 'City is required'),
  about: z.string().trim().max(1500).optional(),
  imageUrl: z.string().trim().url('Enter a valid image URL').optional().or(z.literal('')),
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

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const parsed = doctorRegisterSchema.safeParse(parseJsonBody(req.body));
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid doctor registration details',
    });
  }

  const d = parsed.data;

  try {
    const supabase = getSupabaseAdmin();

    // 1. Create Supabase Auth user
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: d.email.toLowerCase(),
      password: d.password,
      email_confirm: true,
      user_metadata: {
        full_name: d.fullName,
        phone: d.phone,
      },
    });

    if (authError || !authData.user) {
      const status = authError?.message.toLowerCase().includes('already') ? 409 : 400;
      return res.status(status).json({
        success: false,
        error: authError?.message ?? 'Unable to create doctor account',
      });
    }

    const userId = authData.user.id;

    // 2. Ensure public.users has role = 'doctor'
    const { error: userUpdateError } = await supabase
      .from('users')
      .upsert(
        {
          id: userId,
          full_name: d.fullName,
          email: d.email.toLowerCase(),
          phone: d.phone,
          city: d.city,
          role: 'doctor',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

    if (userUpdateError) {
      return res.status(500).json({
        success: false,
        error: `Account created, but failed to assign doctor role: ${userUpdateError.message}`,
      });
    }

    // 3. Create linked public.doctors profile with degree & clinic details
    const { data: doctorProfile, error: doctorError } = await supabase
      .from('doctors')
      .insert({
        id: slugifyDoctorId(d.fullName),
        user_id: userId,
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
        is_active: true,
      })
      .select()
      .single();

    if (doctorError) {
      return res.status(500).json({
        success: false,
        error: `Account created, but failed to save doctor degree profile: ${doctorError.message}`,
      });
    }

    return res.status(201).json({
      success: true,
      data: {
        userId,
        doctor: doctorProfile,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({ success: false, error: message });
  }
}
