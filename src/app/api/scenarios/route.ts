import { NextResponse } from 'next/server';
import { getPublishedScenarios } from '@/server/scenario-service';

export async function GET() {
  try {
    const scenarios = await getPublishedScenarios();
    return NextResponse.json(scenarios);
  } catch (error) {
    console.error('Error fetching scenarios:', error);
    return NextResponse.json(
      { error: 'Failed to fetch scenarios' },
      { status: 500 },
    );
  }
}
