import { getServerSession } from 'next-auth';
import { authOptions } from './auth';
import { prisma } from './db';
import { ServiceError } from './http-errors';

export interface AuthUser {
  id: string;
  email: string;
  name?: string | null;
  role: 'GUEST' | 'USER' | 'TRAINER' | 'ADMIN';
  isAdult: boolean;
}

/**
 * Get current authenticated user session or null.
 */
export async function getAuthUser(): Promise<AuthUser | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const u = session.user as { id?: string; email?: string; name?: string; role?: string; isAdult?: boolean };
  if (!u.id || !u.email) return null;

  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: (u.role as AuthUser['role']) || 'USER',
    isAdult: u.isAdult === true,
  };
}

/**
 * Assert user is authenticated and has confirmed they are 18 or older.
 * Accounts that have not confirmed their age (new Google sign-ins) get a 403
 * with code AGE_REQUIRED until they do.
 */
export async function requireAuthUser(): Promise<AuthUser> {
  const user = await getAuthUser();
  if (!user) {
    throw new Error('UNAUTHORIZED');
  }
  if (!user.isAdult) {
    throw new ServiceError('AGE_REQUIRED', 403, 'Please confirm your age to continue.');
  }
  return user;
}

/** Signed in, age not yet required (for the age confirmation and account deletion endpoints). */
export async function requireSignedIn(): Promise<AuthUser> {
  const user = await getAuthUser();
  if (!user) throw new Error('UNAUTHORIZED');
  return user;
}

/**
 * Assert user has ADMIN role, throwing 403 error message.
 */
export async function requireAdminUser(): Promise<AuthUser> {
  const user = await requireAuthUser();
  if (user.role !== 'ADMIN') {
    throw new Error('FORBIDDEN');
  }
  return user;
}

/**
 * Verify campaign ownership (FR-02).
 */
export async function requireCampaignOwner(campaignId: string, userId: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
  });

  if (!campaign) {
    throw new Error('NOT_FOUND');
  }

  if (campaign.userId !== userId) {
    throw new Error('FORBIDDEN');
  }

  return campaign;
}
