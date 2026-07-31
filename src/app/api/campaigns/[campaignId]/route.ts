import { NextResponse } from 'next/server';
import { requireAuthUser, requireCampaignOwner } from '@/server/permissions';
import { getCampaignState } from '@/server/campaign-service';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const user = await requireAuthUser();
    const { campaignId } = await params;
    await requireCampaignOwner(campaignId, user.id);

    const state = await getCampaignState(campaignId);
    if (!state) {
      return NextResponse.json({ error: 'Campaign state not found' }, { status: 404 });
    }

    return NextResponse.json(state);
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (msg === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (msg === 'NOT_FOUND') return NextResponse.json({ error: 'Not found' }, { status: 404 });

    console.error('Error fetching campaign state:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
