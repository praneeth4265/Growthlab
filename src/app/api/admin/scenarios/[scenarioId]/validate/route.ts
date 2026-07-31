import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/server/permissions';
import { validateScenarioConfig } from '@/server/scenario-service';
import { prisma } from '@/server/db';
import type { CampaignConfigSnapshot } from '@/domain/simulation/types';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ scenarioId: string }> },
) {
  try {
    await requireAdminUser();
    const { scenarioId } = await params;

    const scenario = await prisma.scenario.findUnique({
      where: { id: scenarioId },
      include: { versions: { orderBy: { version: 'desc' }, take: 1 } },
    });

    if (!scenario || scenario.versions.length === 0) {
      return NextResponse.json({ error: 'Scenario not found' }, { status: 404 });
    }

    const latestVersion = scenario.versions[0];
    const config = JSON.parse(latestVersion.config) as CampaignConfigSnapshot;

    const validationResult = validateScenarioConfig(config);
    return NextResponse.json(validationResult);
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (msg === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    console.error('Error validating scenario:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
