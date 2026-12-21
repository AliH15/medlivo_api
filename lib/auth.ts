import type { ApiRequest, ApiResponse } from './http.js';
import { getSupabaseAdmin } from './supabase.js';

export type UserRole = 'patient' | 'doctor' | 'admin';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
}

export function extractBearerToken(req: ApiRequest): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  return token || null;
}

export async function getAuthenticatedUser(
  req: ApiRequest
): Promise<AuthenticatedUser | null> {
  const token = extractBearerToken(req);
  if (!token) return null;

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    return null;
  }

  const { data: profile } = await supabase
    .from('users')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle();

  const role =
    profile?.role === 'admin' || profile?.role === 'doctor'
      ? profile.role
      : 'patient';

  return {
    id: data.user.id,
    email: data.user.email ?? '',
    role,
  };
}

export async function requireRole(
  req: ApiRequest,
  res: ApiResponse,
  allowedRoles: UserRole[]
): Promise<AuthenticatedUser | null> {
  const authUser = await getAuthenticatedUser(req);
  if (!authUser) {
    res.status(401).json({
      success: false,
      error: 'Authentication required',
    });
    return null;
  }

  if (!allowedRoles.includes(authUser.role)) {
    res.status(403).json({
      success: false,
      error: 'You do not have permission to access this resource',
    });
    return null;
  }

  return authUser;
}
