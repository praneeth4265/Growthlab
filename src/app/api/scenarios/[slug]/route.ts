import { NextResponse } from 'next/server';
import { getScenarioPreview } from '@/server/scenario-service';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const preview = await getScenarioPreview(slug);

    if (!preview) {
      return NextResponse.json(
        { error: 'Scenario not found' },
        { status: 404 },
      );
    }

    return NextResponse.json(preview);
  } catch (error) {
    console.error('Error fetching scenario preview:', error);
    return NextResponse.json(
      { error: 'Failed to fetch scenario preview' },
      { status: 500 },
    );
  }
}
