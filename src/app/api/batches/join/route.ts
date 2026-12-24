import { assertAccount } from '@/server/guest-service';
import { NextResponse } from 'next/server';
import { syncAfterResponse } from '@/server/gtm/contact-sync';
import { errorResponse, readJson } from '@/server/http-errors';
import { requireAuthUser } from '@/server/permissions';
import { joinBatch } from '@/server/batch-service';
import { enforceRateLimit } from '@/server/rate-limit';

export async function POST(request: Request) {
  try {
    const user = await requireAuthUser();
    assertAccount(user);
    await enforceRateLimit(`batch-join:${user.id}`, 20, 60 * 60);
    const joined = await joinBatch(user.id, await readJson(request));
    syncAfterResponse(user.id);
    return NextResponse.json(joined);
  } catch (error) {
    return errorResponse(error, 'Error joining batch');
  }
}
