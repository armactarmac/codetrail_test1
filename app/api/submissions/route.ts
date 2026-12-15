import { NextResponse } from 'next/server';
import { clearSubmissions, listSubmissions } from '../../../lib/db';
import { aggregateWeaknessTags } from '../../../lib/weakness';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limitParam = Number(searchParams.get('limit'));
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 500) : 30;
  const submissions = await listSubmissions(limit);
  return NextResponse.json({
    submissions,
    tags: aggregateWeaknessTags(submissions),
    total: submissions.length,
  });
}

export async function DELETE() {
  await clearSubmissions();
  return NextResponse.json({ cleared: true });
}
