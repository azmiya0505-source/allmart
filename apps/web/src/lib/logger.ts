function redactSecrets(message: string): string {
  return message
    .replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://***@')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer ***');
}

/**
 * Logs technical server-side error metadata without exposing credentials, passwords, or full bodies.
 */
export function logServerError(route: string, error: unknown): void {
  const errName = error instanceof Error ? error.name : 'UnknownError';
  const errCode =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : undefined;
  const rawMessage = error instanceof Error ? error.message : String(error);

  const payload = {
    level: 'error',
    route,
    name: errName,
    ...(errCode !== undefined ? { code: errCode } : {}),
    message: redactSecrets(rawMessage),
    timestamp: new Date().toISOString(),
  };

  process.stderr.write(`${JSON.stringify(payload)}\n`);
}
