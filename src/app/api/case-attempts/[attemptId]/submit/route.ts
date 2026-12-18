import { NextResponse } from 'next/server';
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
    return NextResponse.json(await submitAttempt(user.id, attemptId, await request.json()));
  } catch (error) {
    return errorResponse(error, 'Error submitting case');
  }
}
