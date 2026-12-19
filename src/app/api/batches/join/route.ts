import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/http-errors';
import { requireAuthUser } from '@/server/permissions';
import { joinBatch } from '@/server/batch-service';
import { enforceRateLimit } from '@/server/rate-limit';

export async function POST(request: Request) {
  try {
    const user = await requireAuthUser();
    await enforceRateLimit(`batch-join:${user.id}`, 20, 60 * 60);
    return NextResponse.json(await joinBatch(user.id, await request.json()));
  } catch (error) {
    return errorResponse(error, 'Error joining batch');
  }
}
