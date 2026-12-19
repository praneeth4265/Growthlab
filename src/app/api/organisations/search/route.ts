import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/http-errors';
import { requireAuthUser } from '@/server/permissions';
import { enforceRateLimit } from '@/server/rate-limit';
import { ORG_KINDS, searchOrganisations } from '@/server/gtm/organisation-service';

export async function GET(request: Request) {
  try {
    const user = await requireAuthUser();
    await enforceRateLimit(`org-search:${user.id}`, 120, 60);
    const url = new URL(request.url);
    const kind = url.searchParams.get('kind');
    const q = (url.searchParams.get('q') ?? '').slice(0, 100);
    if (!ORG_KINDS.includes(kind as (typeof ORG_KINDS)[number])) return NextResponse.json([]);
    return NextResponse.json(await searchOrganisations(q, kind as (typeof ORG_KINDS)[number]));
  } catch (error) {
    return errorResponse(error, 'Error searching organisations');
  }
}
