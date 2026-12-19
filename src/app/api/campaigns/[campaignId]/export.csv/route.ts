import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/http-errors';
import { requireAuthUser, requireCampaignOwner } from '@/server/permissions';
import { generateCampaignCsv } from '@/server/campaign-service';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const user = await requireAuthUser();
    const { campaignId } = await params;
    await requireCampaignOwner(campaignId, user.id);

    const csvContent = await generateCampaignCsv(campaignId);

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="campaign-${campaignId}.csv"`,
      },
    });
  } catch (error) {
    return errorResponse(error, 'Error in CSV export');
  }
}
