import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/http-errors';
import { saveEnrichment } from '@/server/gtm/organisation-service';
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, verifySignature } from '@/lib/webhook';

/** n8n posts organisation enrichment here, signed with the shared secret. */
export async function POST(request: Request) {
  try {
    const body = await request.text();
    const ok = verifySignature(
      process.env.N8N_WEBHOOK_SECRET ?? '',
      request.headers.get(TIMESTAMP_HEADER),
      request.headers.get(SIGNATURE_HEADER),
      body,
      Math.floor(Date.now() / 1000),
    );
    if (!ok) return NextResponse.json({ error: 'Bad signature' }, { status: 401 });
    await saveEnrichment(JSON.parse(body));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, 'Error saving enrichment');
  }
}
