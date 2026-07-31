import { NextResponse } from 'next/server';
import { requireAuthUser, requireCampaignOwner } from '@/server/permissions';
import { getCampaignReport } from '@/server/campaign-service';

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

    return NextResponse.json(report);
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (msg === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (msg === 'NOT_FOUND') return NextResponse.json({ error: 'Not found' }, { status: 404 });

    console.error('Error fetching campaign report:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
