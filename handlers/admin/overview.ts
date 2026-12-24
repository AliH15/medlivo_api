import type { ApiRequest, ApiResponse } from '../../lib/http.js';
import { applyCors } from '../../lib/cors.js';
import { requireRole } from '../../lib/auth.js';
import { getSupabaseAdmin } from '../../lib/supabase.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const admin = await requireRole(req, res, ['admin']);
    if (!admin) return;

    const supabase = getSupabaseAdmin();

    const [doctorsRes, patientsRes, appointmentsRes] = await Promise.all([
      supabase.from('doctors').select('*').order('created_at', { ascending: false }),
      supabase
        .from('users')
        .select('id, full_name, email, phone, city, role, created_at')
        .eq('role', 'patient')
        .order('created_at', { ascending: false }),
      supabase
        .from('appointments')
        .select('*')
        .order('appointment_date', { ascending: false })
        .order('created_at', { ascending: false }),
    ]);

    if (doctorsRes.error || patientsRes.error || appointmentsRes.error) {
      return res.status(500).json({
        success: false,
        error: 'Failed to load admin overview data',
      });
    }

    const doctors = doctorsRes.data ?? [];
    const patients = patientsRes.data ?? [];
    const appointments = appointmentsRes.data ?? [];

    const pendingAppointments = appointments.filter(
      (a: { status: string }) => a.status === 'Pending'
    ).length;
    const confirmedAppointments = appointments.filter(
      (a: { status: string }) => a.status === 'Confirmed'
    ).length;
    const completedAppointments = appointments.filter(
      (a: { status: string }) => a.status === 'Completed'
    ).length;
    const cancelledAppointments = appointments.filter(
      (a: { status: string }) => a.status === 'Cancelled'
    ).length;

    const specialtyMap = new Map<string, number>();
    let totalRevenuePkr = 0;
    for (const appt of appointments as Array<{
      specialty: string;
      status: string;
      consultation_fee_pkr?: number;
    }>) {
      specialtyMap.set(
        appt.specialty,
        (specialtyMap.get(appt.specialty) ?? 0) + 1
      );
      if (appt.status === 'Confirmed' || appt.status === 'Completed') {
        totalRevenuePkr += appt.consultation_fee_pkr ?? 0;
      }
    }

    const specialtyBreakdown = Array.from(specialtyMap.entries())
      .map(([specialty, count]) => ({ specialty, count }))
      .sort((a, b) => b.count - a.count);

    return res.status(200).json({
      success: true,
      data: {
        analytics: {
          totalDoctors: doctors.length,
          totalPatients: patients.length,
          totalAppointments: appointments.length,
          pendingAppointments,
          confirmedAppointments,
          completedAppointments,
          cancelledAppointments,
          totalRevenuePkr,
          specialtyBreakdown,
        },
        doctors,
        patients,
        appointments,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Server configuration error';
    return res.status(503).json({ success: false, error: message });
  }
}
