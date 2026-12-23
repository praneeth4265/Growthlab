import { NextResponse } from 'next/server';
import { requireAuthUser, requireCampaignOwner } from '@/server/permissions';
import { assertMayPlayCampaign } from '@/server/guest-service';
import type { CampaignConfigSnapshot } from '@/domain/simulation/types';
import { launchCampaign } from '@/server/campaign-service';
import { errorResponse } from '@/server/http-errors';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const user = await requireAuthUser();
    const { campaignId } = await params;
    const campaign = await requireCampaignOwner(campaignId, user.id);
    // Checked again here, because several briefings can be opened before any of them starts.
    await assertMayPlayCampaign(user, (JSON.parse(campaign.configSnapshot) as CampaignConfigSnapshot).scenarioSlug);

    return NextResponse.json(await launchCampaign(campaignId));
  } catch (error) {
    return errorResponse(error, 'Error launching campaign');
  }
}
