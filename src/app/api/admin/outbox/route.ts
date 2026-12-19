import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/http-errors';
import { requireAdminUser } from '@/server/permissions';
import { drainOutbox, retryDeadMessages } from '@/server/gtm/outbox';

/** Admin: requeue dead messages and try to deliver now. */
export async function POST() {
  try {
    await requireAdminUser();
    const requeued = await retryDeadMessages();
    return NextResponse.json({ requeued, ...(await drainOutbox({ limit: 50 })) });
  } catch (error) {
    return errorResponse(error, 'Error retrying outbox');
  }
}
