import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/http-errors';
import { requireAuthUser, requireCampaignOwner } from '@/server/permissions';
import { getCampaignReport } from '@/server/campaign-service';
import { getRunReward } from '@/server/progress-service';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const user = await requireAuthUser();
    const { campaignId } = await params;
    await requireCampaignOwner(campaignId, user.id);

    const report = await getCampaignReport(campaignId);
    if (!report) {
      return NextResponse.json(
        { error: 'Report not available — campaign is not completed yet' },
        { status: 400 },
      );
    }

    return NextResponse.json({ ...report, reward: await getRunReward(user.id, campaignId) });
  } catch (error) {
    return errorResponse(error, 'Error in campaign report');
  }
}
