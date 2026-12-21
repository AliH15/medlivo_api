import { z } from 'zod';
import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

const querySchema = z.object({
  doctorId: z.string().trim().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const parsed = querySchema.safeParse({
    doctorId: req.query.doctorId,
    date: req.query.date,
  });

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: 'Valid doctorId and date (YYYY-MM-DD) are required',
    });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('appointments')
      .select('appointment_time')
      .eq('doctor_id', parsed.data.doctorId)
      .eq('appointment_date', parsed.data.date)
      .neq('status', 'Cancelled');

    if (error) {
      return res.status(500).json({
        success: false,
        error: 'Failed to load booked slots',
      });
    }

    const bookedTimes = (data ?? []).map(
      (row: { appointment_time: string }) => row.appointment_time
    );

    return res.status(200).json({
      success: true,
      data: { bookedTimes },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({
      success: false,
      error: message,
    });
  }
}
