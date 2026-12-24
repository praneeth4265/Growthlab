import { assertAccount } from '@/server/guest-service';
import { NextResponse } from 'next/server';
import { syncAfterResponse } from '@/server/gtm/contact-sync';
import { errorResponse, readJson } from '@/server/http-errors';
import { requireAuthUser } from '@/server/permissions';
import { createBatch, listMyBatches } from '@/server/batch-service';
import { enforceRateLimit } from '@/server/rate-limit';

export async function GET() {
  try {
    const user = await requireAuthUser();
    return NextResponse.json(await listMyBatches(user.id));
  } catch (error) {
    return errorResponse(error, 'Error listing batches');
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuthUser();
    assertAccount(user);
    await enforceRateLimit(`batch-create:${user.id}`, 10, 24 * 60 * 60);
    const batch = await createBatch(user.id, await readJson(request));
    syncAfterResponse(user.id);
    return NextResponse.json(batch, { status: 201 });
  } catch (error) {
    return errorResponse(error, 'Error creating batch');
  }
}
