import { NextResponse } from 'next/server';
import { requireAuthUser } from '@/server/permissions';
import { getProgress } from '@/server/progress-service';
import { errorResponse } from '@/server/http-errors';

export async function GET() {
  try {
    const user = await requireAuthUser();
    return NextResponse.json(await getProgress(user.id));
  } catch (error) {
    return errorResponse(error, 'Error loading progress');
  }
}
