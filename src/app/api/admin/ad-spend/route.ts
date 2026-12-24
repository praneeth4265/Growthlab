import { NextResponse } from 'next/server';
import { errorResponse, readJson } from '@/server/http-errors';
import { requireAdminUser } from '@/server/permissions';
import { addAdSpend } from '@/server/gtm/admin-metrics';

export async function POST(request: Request) {
  try {
    await requireAdminUser();
    await addAdSpend(await readJson(request));
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return errorResponse(error, 'Error saving ad spend');
  }
}
