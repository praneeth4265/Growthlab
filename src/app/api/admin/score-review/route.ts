import { NextResponse } from 'next/server';
import { errorResponse, readJson } from '@/server/http-errors';
import { requireAdminUser } from '@/server/permissions';
import { getScoreReview, recordScoreReview } from '@/server/gtm/admin-metrics';

export async function GET() {
  try {
    await requireAdminUser();
    return NextResponse.json(await getScoreReview());
  } catch (error) {
    return errorResponse(error, 'Error loading score review');
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminUser();
    await recordScoreReview(await readJson(request));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, 'Error saving score review');
  }
}
