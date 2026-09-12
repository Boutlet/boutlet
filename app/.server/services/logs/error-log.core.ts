import { randomUUID } from 'node:crypto';

// Only error text and an explicit context allowlist are accepted: never serialize
// a Request, response body, session or arbitrary Error properties into telemetry.
export const sanitizeErrorText = (value: unknown, limit = 2000): string => {
  if (typeof value !== 'string') return '';
  return value
    .slice(0, Math.max(limit * 2, 4000))
    .replace(/\b[a-z][a-z0-9+.-]{0,31}:\/\/[^\s<>"']+/gi, (value) => {
      try {
        const url = new URL(value);
        return `${url.protocol}//${url.host}${url.pathname}`;
      } catch {
        return '[url]';
      }
    })
    .replace(/\b[A-Z0-9._%+-]{1,64}@[A-Z0-9.-]{1,253}\.[A-Z]{2,63}\b/gi, '[email]')
    .replace(/\bBearer\s+[^\s,;"']+/gi, 'Bearer [redacted]')
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[token]')
    .replace(/((?:cookie|authorization)["']?\s*[=:]\s*)[^\r\n]+/gi, '$1[redacted]')
    .replace(
      /((?:password|secret|token|(?:access|refresh|id)[_-]?token|api[_-]?key|session(?:key|id)?|code)["']?\s*[=:]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s,;}]+)/gi,
      '$1[redacted]',
    )
    .replace(/\p{Cc}/gu, (character) =>
      ['\n', '\r', '\t'].includes(character) ? character : '',
    )
    .slice(0, limit);
};

export type ErrorLogSource =
  | 'server'
  | 'react-router-server'
  | 'react-router-client'
  | 'loader-fallback'
  | 'proxy-visitor';
export type ErrorLogKind = 'loader' | 'action' | 'render' | 'request' | 'background';

export interface ErrorLogInput {
  message: string;
  source: ErrorLogSource;
  kind?: ErrorLogKind;
  operation?: string;
  eventId?: string;
  requestId?: string;
  method?: string;
  path?: string;
  status?: number;
  userAgent?: string;
  acceptLanguage?: string;
  language?: string;
  platform?: string;
  appVersion?: string;
  viewport?: { width: number; height: number };
  release?: string;
  componentStack?: string;
  cause?: string;
  code?: string;
  name?: string;
  stack?: string;
}

export type ErrorLogRecord = ErrorLogInput & {
  eventId: string;
  createdAt: Date;
  expiresAt: Date;
};

// Calendar months in UTC, clamping August 31 to February 28/29, for example.
export function errorLogExpiresAt(createdAt: Date): Date {
  if (!Number.isFinite(createdAt.getTime())) throw new Error('Invalid createdAt');
  const result = new Date(createdAt);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + 6);
  const lastDay = new Date(result);
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
  result.setUTCDate(Math.min(day, lastDay.getUTCDate()));
  return result;
}

export const ERROR_LOG_INDEXES = [
  { key: { expiresAt: 1 as const }, name: 'error_log_expiry', expireAfterSeconds: 0 },
  {
    key: { eventId: 1 as const },
    name: 'error_log_event',
    unique: true,
    partialFilterExpression: { eventId: { $type: 'string' } },
  },
];

// Reading arbitrary properties through a getter must not break error handling.
export function errorProperty(error: unknown, key: string): unknown {
  try {
    return error && typeof error === 'object'
      ? (error as Record<string, unknown>)[key]
      : undefined;
  } catch {
    return undefined;
  }
}

export function errorStatus(error: unknown): number {
  const init =
    errorProperty(error, 'type') === 'DataWithResponseInit'
      ? errorProperty(error, 'init')
      : undefined;
  for (const value of [
    errorProperty(error, 'status'),
    errorProperty(error, 'statusCode'),
    errorProperty(init, 'status'),
  ]) {
    if (
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= 100 &&
      value <= 599
    )
      return value;
  }
  return 500;
}

export function shouldReportError(
  error: unknown,
  options: { aborted?: boolean; includeExpectedErrors?: boolean } = {},
) {
  if (options.aborted) return false;
  const status = errorStatus(error);
  return status >= 500 || (status >= 400 && !!options.includeExpectedErrors);
}

export function errorDetails(
  error: unknown,
): Pick<ErrorLogInput, 'name' | 'message' | 'stack' | 'cause' | 'code'> {
  const text = (value: unknown) => (typeof value === 'string' ? value : undefined);
  const code = errorProperty(error, 'code');
  const seen = new Set<unknown>([error]);
  let remaining = 8;
  const causes: string[] = [];
  const visit = (value: unknown, depth: number) => {
    if (value == null || depth > 3 || remaining-- <= 0 || seen.has(value)) return;
    seen.add(value);
    if (typeof value === 'string') causes.push(sanitizeErrorText(value, 1000));
    else if (value instanceof Error) {
      causes.push(
        sanitizeErrorText(`${value.name}: ${value.message}\n${value.stack || ''}`, 2000),
      );
      visit(errorProperty(value, 'cause'), depth + 1);
      if (value instanceof AggregateError)
        for (const child of value.errors.slice(0, 4)) visit(child, depth + 1);
    }
  };
  visit(errorProperty(error, 'cause'), 0);
  if (error instanceof AggregateError)
    for (const child of error.errors.slice(0, 4)) visit(child, 0);
  return {
    name:
      text(errorProperty(error, 'name')) ||
      (error instanceof Response ? 'Response' : 'Error'),
    message:
      text(errorProperty(error, 'message')) ||
      (typeof error === 'string'
        ? error
        : error instanceof Response
          ? `HTTP ${error.status} ${error.statusText}`
          : 'Unknown error'),
    stack: text(errorProperty(error, 'stack')),
    code: typeof code === 'number' ? String(code) : text(code),
    cause: causes.length ? causes.join('\nCaused by: ').slice(0, 4000) : undefined,
  };
}

export function sanitizeErrorLog(input: ErrorLogInput, now = new Date()): ErrorLogRecord {
  const result: ErrorLogRecord = {
    source: input.source,
    eventId: sanitizeErrorText(input.eventId, 128) || randomUUID(),
    message: sanitizeErrorText(input.message) || 'Unknown error',
    createdAt: new Date(now),
    expiresAt: errorLogExpiresAt(now),
  };
  if (['loader', 'action', 'render', 'request', 'background'].includes(input.kind))
    result.kind = input.kind;
  const limits = {
    operation: 120,
    requestId: 128,
    method: 16,
    name: 160,
    code: 160,
    userAgent: 1000,
    acceptLanguage: 500,
    language: 32,
    platform: 64,
    appVersion: 64,
    release: 128,
    stack: 12000,
    componentStack: 8000,
    cause: 4000,
  } as const;
  for (const [key, limit] of Object.entries(limits)) {
    const value = sanitizeErrorText(input[key as keyof typeof limits], limit);
    if (value) result[key] = value;
  }
  if (input.path) result.path = sanitizeErrorText(input.path.split(/[?#]/)[0], 1000);
  if (Number.isInteger(input.status) && input.status >= 100 && input.status <= 599)
    result.status = input.status;
  if (input.viewport) {
    const { width, height } = input.viewport;
    if (
      [width, height].every(
        (value) => Number.isInteger(value) && value >= 0 && value <= 10000,
      )
    )
      result.viewport = { width, height };
  }
  return result;
}

export const withErrorLogDeadline = async <T>(
  work: Promise<T>,
  timeoutMs = 1500,
): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Diagnostic operation timed out')),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};

export type ErrorLogEmitter = (record: ErrorLogRecord, message: string) => void;
export type ErrorLogPersistence = (record: ErrorLogRecord) => Promise<void>;
export const consoleErrorLog: ErrorLogEmitter = (record, message) =>
  console.error(message, record);

function emitSafely(emit: ErrorLogEmitter, record: ErrorLogRecord, message: string) {
  try {
    emit(record, message);
  } catch {
    /* Diagnostics cannot replace the original response. */
  }
}

export async function saveErrorLog(
  record: ErrorLogRecord,
  persist: ErrorLogPersistence,
  emit = consoleErrorLog,
): Promise<void> {
  emitSafely(emit, record, '[error-log] Application error');
  try {
    await withErrorLogDeadline(Promise.resolve().then(() => persist(record)));
  } catch {
    emitSafely(consoleErrorLog, record, '[error-log] MongoDB write unavailable');
  }
}

export type ErrorLogScope = WeakMap<object, Promise<void>>;

// Store the promise before starting I/O: concurrent catch/global handlers share it.
// Distinct Error instances are independent, even if their messages are identical.
export function reportErrorOnce(
  error: unknown,
  scope: ErrorLogScope,
  input: Omit<ErrorLogInput, 'message'>,
  persist: ErrorLogPersistence,
  emit = consoleErrorLog,
): Promise<void> {
  const identity = error && typeof error === 'object' ? error : undefined;
  if (identity && scope.has(identity)) return scope.get(identity)!;
  const work = Promise.resolve().then(async () => {
    try {
      const record = sanitizeErrorLog({ ...input, ...errorDetails(error) });
      await saveErrorLog(record, persist, emit);
    } catch {
      // Even malformed thrown values or diagnostic getters must not escape.
      try {
        console.error('[error-log] Error report could not be serialized');
      } catch {
        /* best effort */
      }
    }
  });
  if (identity) scope.set(identity, work);
  return work;
}
