import { NextResponse } from 'next/server';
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
    const msg = (error as Error).message;
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (msg === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (msg === 'NOT_FOUND') return NextResponse.json({ error: 'Not found' }, { status: 404 });

    console.error('Error exporting CSV:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
