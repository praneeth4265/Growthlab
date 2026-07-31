import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/server/permissions';
import { publishScenarioSchema } from '@/validation/scenario';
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
    const body = await request.json();
    const validated = publishScenarioSchema.parse(body);

    const scenario = await prisma.scenario.findUnique({
      where: { id: scenarioId },
      include: { versions: { orderBy: { version: 'desc' }, take: 1 } },
    });

    if (!scenario || scenario.versions.length === 0) {
      return NextResponse.json({ error: 'Scenario not found' }, { status: 404 });
    }

    const latestVersion = scenario.versions[0];
    const config = JSON.parse(latestVersion.config) as CampaignConfigSnapshot;

    // Validate scenario configuration before publishing
    const validation = validateScenarioConfig(config);
    if (!validation.valid) {
      return NextResponse.json(
        { error: 'Scenario configuration failed validation', errors: validation.errors },
        { status: 422 },
      );
    }

    // Transactionally update scenario status to PUBLISHED and set publishedAt
    const updated = await prisma.$transaction(async (tx: any) => {
      await tx.scenarioVersion.update({
        where: { id: latestVersion.id },
        data: { publishedAt: new Date() },
      });

      return tx.scenario.update({
        where: { id: scenarioId },
        data: { status: 'PUBLISHED' },
        include: { versions: { orderBy: { version: 'desc' } } },
      });
    });

    return NextResponse.json(updated);
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (msg === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    console.error('Error publishing scenario:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
