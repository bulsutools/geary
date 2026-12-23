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
  console.error(
    JSON.stringify({
      level: 'error',
      ts: new Date().toISOString(),
      scope: context.scope,
      ...(context.route ? { route: context.route } : {}),
      ...(context.requestId ? { requestId: context.requestId } : {}),
      ...(context.status !== undefined ? { status: context.status } : {}),
      error: { name: errorName, message: errorMessage },
      ...(context.detail ? { detail: context.detail } : {}),
    }),
  );
}
