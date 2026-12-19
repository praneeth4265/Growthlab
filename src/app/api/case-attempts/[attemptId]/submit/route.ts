import { NextResponse } from 'next/server';
import { syncAfterResponse } from '@/server/gtm/contact-sync';
import { requireAuthUser } from '@/server/permissions';
import { submitAttempt } from '@/server/case-service';
import { errorResponse } from '@/server/http-errors';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
) {
  try {
    const user = await requireAuthUser();
    const { attemptId } = await params;
    const result = await submitAttempt(user.id, attemptId, await request.json());
    syncAfterResponse(user.id);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, 'Error submitting case');
  }
}
