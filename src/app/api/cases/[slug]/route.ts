import { NextResponse } from 'next/server';
import { requireAuthUser } from '@/server/permissions';
import { getCaseForPlay } from '@/server/case-service';
import { errorResponse } from '@/server/http-errors';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    await requireAuthUser();
    const { slug } = await params;
    return NextResponse.json(getCaseForPlay(slug));
  } catch (error) {
    return errorResponse(error, 'Error loading case');
  }
}
