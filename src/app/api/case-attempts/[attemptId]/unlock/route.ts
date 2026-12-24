import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/server/permissions';
import { unlockEvidence } from '@/server/case-service';
import { errorResponse, readJson } from '@/server/http-errors';

const bodySchema = z.strictObject({ cardId: z.string().min(1).max(50) });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
) {
  try {
    const user = await requireAuthUser();
    const { attemptId } = await params;
    const { cardId } = bodySchema.parse(await readJson(request));
    return NextResponse.json(await unlockEvidence(user, attemptId, cardId));
  } catch (error) {
    return errorResponse(error, 'Error unlocking evidence');
  }
}
