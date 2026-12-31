import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const supabase = getSupabaseAdmin();
    const todayIso = new Date().toISOString().slice(0, 10);

    const [doctorsRes, availabilityRes] = await Promise.all([
      supabase
        .from('doctors')
        .select('*')
        .eq('is_active', true)
        .order('rating', { ascending: false }),
      supabase
        .from('availability')
        .select('doctor_id, available_date, time_slots')
        .gte('available_date', todayIso)
        .order('available_date', { ascending: true }),
    ]);

    if (doctorsRes.error) {
      return res.status(500).json({
        success: false,
        error: 'Failed to load doctors',
      });
    }

    const availMap = new Map<
      string,
      Array<{ date: string; slots: string[] }>
    >();

    for (const row of (availabilityRes.data ?? []) as Array<{
      doctor_id: string;
      available_date: string;
      time_slots: string[];
    }>) {
      const existing = availMap.get(row.doctor_id) ?? [];
      existing.push({
        date: row.available_date,
        slots: row.time_slots ?? [],
      });
      availMap.set(row.doctor_id, existing);
    }

    const doctors = (doctorsRes.data ?? []).map(
      (doc: {
        id: string;
        full_name: string;
        specialty: string;
        qualification: string;
        experience_years: number;
        consultation_fee_pkr: number;
        clinic_name: string;
        clinic_address: string;
        city: string;
        rating: number;
        review_count: number;
        image_url: string | null;
        about: string;
        languages: string[];
      }) => ({
        id: doc.id,
        fullName: doc.full_name,
        specialty: doc.specialty,
        qualification: doc.qualification,
        experienceYears: doc.experience_years,
        consultationFeePkr: doc.consultation_fee_pkr,
        clinicName: doc.clinic_name,
        clinicAddress: doc.clinic_address,
        city: doc.city,
        rating: Number(doc.rating),
        reviewCount: doc.review_count,
        imageUrl: doc.image_url ?? undefined,
        about: doc.about,
        languages: doc.languages ?? ['English', 'Urdu'],
        availability: availMap.get(doc.id) ?? [],
        reviews: [],
      })
    );

    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    return res.status(200).json({ success: true, data: doctors });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({ success: false, error: message });
  }
}
