import Stripe from 'stripe';
import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripeKey || !webhookSecret) {
    return res.status(503).json({
      success: false,
      error: 'Stripe webhook is not configured.',
    });
  }

  const signature = req.headers['stripe-signature'];
  if (!signature || typeof signature !== 'string') {
    return res.status(400).json({ success: false, error: 'Missing stripe-signature' });
  }

  try {
    const stripe = new Stripe(stripeKey);
    const rawBody =
      typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});

    const event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const appointmentId = session.metadata?.appointmentId;

      if (appointmentId) {
        const supabase = getSupabaseAdmin();
        await supabase
          .from('appointments')
          .update({
            payment_status: 'paid',
            status: 'Confirmed',
            updated_at: new Date().toISOString(),
          })
          .eq('id', appointmentId);
      }
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Webhook verification failed';
    return res.status(400).json({ success: false, error: message });
  }
}
