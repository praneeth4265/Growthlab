import { NextResponse } from 'next/server';
import { z } from 'zod';

/**
 * An expected failure with a stable code, an HTTP status and a message that is
 * safe to show to the user.
 */
export class ServiceError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
    public readonly details?: string[],
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}

/** Prisma unique-constraint violation (P2002), e.g. a concurrent duplicate write. */
export function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}

const PERMISSION_ERRORS: Record<string, { status: number; message: string }> = {
  UNAUTHORIZED: { status: 401, message: 'Unauthorized' },
  FORBIDDEN: { status: 403, message: 'Forbidden' },
  NOT_FOUND: { status: 404, message: 'Not found' },
};

/** The request body as JSON, or a 400 when it is empty or broken. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ServiceError('BAD_JSON', 400, 'The request could not be read.');
  }
}

/** Convert any thrown error into a JSON response. Unknown errors become a logged 500. */
export function errorResponse(error: unknown, context: string): NextResponse {
  if (error instanceof ServiceError) {
    return NextResponse.json(
      { error: error.message, code: error.code, details: error.details },
      { status: error.status },
    );
  }

  if (error instanceof z.ZodError) {
    return NextResponse.json(
      { error: 'Validation failed', code: 'VALIDATION_FAILED', details: error.issues },
      { status: 422 },
    );
  }

  const known = error instanceof Error ? PERMISSION_ERRORS[error.message] : undefined;
  if (known) {
    return NextResponse.json({ error: known.message, code: error instanceof Error ? error.message : undefined }, { status: known.status });
  }

  console.error(`${context}:`, error);
  return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
}
