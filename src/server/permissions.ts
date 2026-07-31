import { getServerSession } from 'next-auth';
import { authOptions } from './auth';
import { prisma } from './db';

export interface AuthUser {
  id: string;
  email: string;
  name?: string | null;
  role: 'USER' | 'ADMIN';
}

/**
 * Get current authenticated user session or null.
 */
export async function getAuthUser(): Promise<AuthUser | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const u = session.user as { id?: string; email?: string; name?: string; role?: string };
  if (!u.id || !u.email) return null;

  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: (u.role as 'USER' | 'ADMIN') || 'USER',
  };
}

/**
 * Assert user is authenticated, throwing 401 error message.
 */
export async function requireAuthUser(): Promise<AuthUser> {
  const user = await getAuthUser();
  if (!user) {
    throw new Error('UNAUTHORIZED');
  }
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
