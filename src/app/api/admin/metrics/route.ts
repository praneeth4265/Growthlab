import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/http-errors';
import { requireAdminUser } from '@/server/permissions';
import { getAdminMetrics } from '@/server/gtm/admin-metrics';

export async function GET(request: Request) {
  try {
    await requireAdminUser();
    const days = Math.min(Math.max(Number(new URL(request.url).searchParams.get('days') ?? 30) || 30, 1), 365);
    return NextResponse.json(await getAdminMetrics(days));
  } catch (error) {
    return errorResponse(error, 'Error loading admin metrics');
  }
}
