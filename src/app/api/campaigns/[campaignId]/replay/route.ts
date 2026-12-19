import { NextResponse } from 'next/server';
import { enforceRateLimit } from '@/server/rate-limit';
import { requireAuthUser, requireCampaignOwner } from '@/server/permissions';
import { replayCampaign } from '@/server/campaign-service';
import { errorResponse } from '@/server/http-errors';

/** Start a new run of the same brief. The original campaign is not changed. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const user = await requireAuthUser();
    await enforceRateLimit(`run-create:${user.id}`, 30, 3600);
    const { campaignId } = await params;
    await requireCampaignOwner(campaignId, user.id);

    return NextResponse.json(await replayCampaign(campaignId), { status: 201 });
  } catch (error) {
    return errorResponse(error, 'Error replaying campaign');
  }
}
