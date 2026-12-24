import { NextResponse } from 'next/server';
import { z } from 'zod';
import { errorResponse, readJson } from '@/server/http-errors';
import { requireSignedIn } from '@/server/permissions';
import { confirmAge } from '@/server/account-service';
import { requestContext } from '@/server/request-context';

/** Only the yes/no answer arrives here; the date of birth stays in the browser. */
const schema = z.strictObject({ isAdult: z.boolean() });

export async function POST(request: Request) {
  try {
    const user = await requireSignedIn();
    const { isAdult } = schema.parse(await readJson(request));
    return NextResponse.json(await confirmAge(user.id, isAdult, requestContext(request.headers)));
  } catch (error) {
    return errorResponse(error, 'Error confirming age');
  }
}
