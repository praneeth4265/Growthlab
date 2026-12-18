import { NextResponse } from 'next/server';
import { requireAuthUser } from '@/server/permissions';
import { listCases } from '@/server/case-service';
import { errorResponse } from '@/server/http-errors';

export async function GET() {
  try {
    const user = await requireAuthUser();
    return NextResponse.json(await listCases(user.id));
  } catch (error) {
    return errorResponse(error, 'Error listing cases');
  }
}
