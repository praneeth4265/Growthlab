import { NextResponse } from 'next/server';
import { requireAuthUser, requireCampaignOwner } from '@/server/permissions';
import { getCampaignState } from '@/server/campaign-service';
import { errorResponse } from '@/server/http-errors';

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
    return errorResponse(error, 'Error fetching campaign state');
  }
}
