import { NextResponse } from 'next/server';
import { requireAuthUser, requireCampaignOwner } from '@/server/permissions';
import { resumeCampaign } from '@/server/campaign-service';
import { errorResponse } from '@/server/http-errors';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const user = await requireAuthUser();
    const { campaignId } = await params;
    await requireCampaignOwner(campaignId, user.id);

    return NextResponse.json(await resumeCampaign(campaignId));
  } catch (error) {
    return errorResponse(error, 'Error trying to resume campaign');
  }
}
