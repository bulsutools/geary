export interface ServerErrorContext {
  scope: string;
  route?: string;
  requestId?: string;
  status?: number;
  detail?: Record<string, string | number | boolean | undefined>;
}

/** Log structured error JSON without secrets, cookies, or PII. */
export function logServerError(err: unknown, context: ServerErrorContext): void {
  const errorName = err instanceof Error ? err.name : typeof err;
  const errorMessage = err instanceof Error ? err.message.slice(0, 300) : String(err).slice(0, 300);
  const causes: string[] = [];
  let cursor: unknown = err instanceof Error ? (err as { cause?: unknown }).cause : undefined;
  for (let i = 0; i < 3 && cursor !== undefined; i++) {
    const label =
      cursor instanceof Error
        ? `${cursor.name}: ${cursor.message}`
        : String(cursor);
    const code = (cursor as { code?: unknown })?.code;
    causes.push((code ? `${label} [${String(code)}]` : label).slice(0, 200));
    cursor = cursor instanceof Error ? (cursor as { cause?: unknown }).cause : undefined;
  }
  const errorCause = causes.length > 0 ? causes.join(' <- ').slice(0, 300) : undefined;
  console.error(
    JSON.stringify({
      level: 'error',
      ts: new Date().toISOString(),
      scope: context.scope,
      ...(context.route ? { route: context.route } : {}),
      ...(context.requestId ? { requestId: context.requestId } : {}),
      ...(context.status !== undefined ? { status: context.status } : {}),
      error: { name: errorName, message: errorMessage, ...(errorCause ? { cause: errorCause } : {}) },
      ...(context.detail ? { detail: context.detail } : {}),
    }),
  );
}
