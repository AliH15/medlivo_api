import Stripe from 'stripe';
import { z } from 'zod';
import { parseJsonBody, type ApiRequest, type ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

const checkoutSchema = z.object({
  appointmentId: z.string().uuid('Valid appointment ID is required'),
});

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    return res.status(503).json({
      success: false,
      error: 'Stripe payments are not configured yet (missing STRIPE_SECRET_KEY).',
    });
  }

  const parsed = checkoutSchema.safeParse(parseJsonBody(req.body));
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid checkout request',
    });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: appt, error } = await supabase
      .from('appointments')
      .select(
        'id, appointment_code, doctor_id, doctor_name, specialty, consultation_fee_pkr, patient_email, appointment_date, appointment_time, payment_status'
      )
      .eq('id', parsed.data.appointmentId)
      .maybeSingle();

    if (error || !appt) {
      return res.status(404).json({
        success: false,
        error: 'Appointment not found',
      });
    }

    if (appt.payment_status === 'paid') {
      return res.status(400).json({
        success: false,
        error: 'This appointment is already paid.',
      });
    }

    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(
      /\/+$/,
      ''
    );

    const stripe = new Stripe(stripeKey);
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: appt.patient_email,
      line_items: [
        {
          price_data: {
            currency: 'pkr',
            unit_amount: appt.consultation_fee_pkr * 100,
            product_data: {
              name: `Consultation: ${appt.doctor_name} (${appt.specialty})`,
              description: `Appointment ${appt.appointment_code} on ${appt.appointment_date} at ${appt.appointment_time}`,
            },
          },
          quantity: 1,
        },
      ],
      metadata: {
        appointmentId: appt.id,
        appointmentCode: appt.appointment_code,
      },
      success_url: `${frontendUrl}/track?code=${encodeURIComponent(
        appt.appointment_code
      )}&paid=true`,
      cancel_url: `${frontendUrl}/book/${encodeURIComponent(
        appt.doctor_id
      )}?cancelled=true`,
    });

    await supabase
      .from('appointments')
      .update({ stripe_session_id: session.id })
      .eq('id', appt.id);

    return res.status(200).json({
      success: true,
      data: { url: session.url, sessionId: session.id },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to initialize Stripe checkout';
    return res.status(500).json({ success: false, error: message });
  }
}
