import { z } from 'zod';
import { parseJsonBody, type ApiRequest, type ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { getAuthenticatedUser } from '../../lib/auth.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

const reviewSchema = z.object({
  doctorId: z.string().trim().min(1, 'Doctor ID is required'),
  patientName: z.string().trim().min(2, 'Name is required').max(100),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5, 'Please write a short review').max(800),
});

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const authUser = await getAuthenticatedUser(req);
  if (!authUser) {
    return res.status(401).json({
      success: false,
      error: 'Please sign in to submit a review',
    });
  }

  const parsed = reviewSchema.safeParse(parseJsonBody(req.body));
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid review payload',
    });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: created, error } = await supabase
      .from('reviews')
      .insert({
        doctor_id: parsed.data.doctorId,
        patient_id: authUser.id,
        patient_name: parsed.data.patientName,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
        verified_visit: true,
      })
      .select()
      .single();

    if (error) {
      return res.status(500).json({
        success: false,
        error: 'Failed to submit review',
      });
    }

    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({ success: false, error: message });
  }
}
