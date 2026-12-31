import { z } from 'zod';
import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

const querySchema = z.object({
  id: z.string().trim().min(1, 'Doctor ID is required'),
});

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const parsed = querySchema.safeParse({ id: req.query.id });
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: 'Valid doctor id query parameter is required',
    });
  }

  try {
    const supabase = getSupabaseAdmin();
    const todayIso = new Date().toISOString().slice(0, 10);

    const [docRes, availRes, reviewsRes] = await Promise.all([
      supabase
        .from('doctors')
        .select('*')
        .eq('id', parsed.data.id)
        .eq('is_active', true)
        .maybeSingle(),
      supabase
        .from('availability')
        .select('available_date, time_slots')
        .eq('doctor_id', parsed.data.id)
        .gte('available_date', todayIso)
        .order('available_date', { ascending: true }),
      supabase
        .from('reviews')
        .select('id, patient_name, rating, comment, verified_visit, created_at')
        .eq('doctor_id', parsed.data.id)
        .order('created_at', { ascending: false }),
    ]);

    if (docRes.error) {
      return res.status(500).json({
        success: false,
        error: 'Failed to load doctor profile',
      });
    }

    if (!docRes.data) {
      return res.status(404).json({
        success: false,
        error: 'Doctor not found',
      });
    }

    const doc = docRes.data;
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    return res.status(200).json({
      success: true,
      data: {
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
        availability: (availRes.data ?? []).map(
          (row: { available_date: string; time_slots: string[] }) => ({
            date: row.available_date,
            slots: row.time_slots ?? [],
          })
        ),
        reviews: (reviewsRes.data ?? []).map(
          (r: {
            id: string;
            patient_name: string;
            rating: number;
            comment: string;
            verified_visit: boolean;
            created_at: string;
          }) => ({
            id: r.id,
            patientName: r.patient_name,
            rating: r.rating,
            date: new Date(r.created_at).toLocaleDateString('en-PK', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }),
            comment: r.comment,
            verifiedVisit: r.verified_visit,
          })
        ),
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({ success: false, error: message });
  }
}
