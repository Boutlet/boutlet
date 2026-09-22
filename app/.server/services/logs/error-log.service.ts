import { randomUUID } from 'node:crypto';

import {
  createContext,
  isRouteErrorResponse,
  type LoaderFunctionArgs,
  type RouterContextProvider,
} from 'react-router';

import { handleServerError } from '../../lib/utils';
import {
  type ErrorLogPersistence,
  type ErrorLogScope,
  errorProperty,
  errorStatus,
  reportErrorOnce,
  shouldReportError,
} from './error-log.core';
import { persistErrorLog } from './error-log.mongo';

type DiagnosticContext = { requestId: string; errors: ErrorLogScope };
const diagnosticContext = createContext<DiagnosticContext | null>(null);
const fallbackContexts = new WeakMap<Request, DiagnosticContext>();

// Independent of authentication, cookies and locale initialization. React Router
// clones Requests for loaders; RouterContextProvider is shared with handleError.
function getDiagnostics(request: Request, context?: Readonly<RouterContextProvider>) {
  let diagnostics = context?.get(diagnosticContext) ?? fallbackContexts.get(request);
  if (!diagnostics) {
    const forwardedId = request.headers.get('x-request-id');
    diagnostics = {
      requestId:
        forwardedId && /^[a-zA-Z0-9_-]{1,128}$/.test(forwardedId)
          ? forwardedId
          : randomUUID(),
      errors: new WeakMap(),
    };
    if (context) context.set(diagnosticContext, diagnostics);
    else fallbackContexts.set(request, diagnostics);
  }
  return diagnostics;
}

export type ControllerErrorOptions = {
  request: Request;
  context?: Readonly<RouterContextProvider>;
  kind: 'loader' | 'action' | 'render';
  operation: string;
  includeExpectedErrors?: boolean;
  language?: string;
  release?: string;
};

// Factory also permits isolated tests without opening a database connection.
export function createControllerErrorHandlers(
  persist: ErrorLogPersistence = persistErrorLog,
) {
  async function reportControllerError(
    error: unknown,
    options: ControllerErrorOptions,
  ): Promise<void> {
    try {
      const original = isRouteErrorResponse(error)
        ? (errorProperty(error, 'error') ?? error)
        : error;
      if (
        !shouldReportError(error, { ...options, aborted: options.request.signal.aborted })
      )
        return;
      const diagnostics = getDiagnostics(options.request, options.context);
      await reportErrorOnce(
        original,
        diagnostics.errors,
        {
          source: 'react-router-server',
          kind: options.kind,
          operation: options.operation,
          requestId: diagnostics.requestId,
          method: options.request.method,
          path: new URL(options.request.url).pathname,
          status: errorStatus(error),
          userAgent: options.request.headers.get('user-agent') ?? undefined,
          acceptLanguage: options.request.headers.get('accept-language') ?? undefined,
          language: options.language,
          release: options.release ?? process.env.APP_RELEASE,
        },
        persist,
      );
    } catch {
      // handleError is invoked without await by React Router, so never reject.
      try {
        console.error('[error-log] Controller error report unavailable');
      } catch {
        /* best effort */
      }
    }
  }

  function withControllerErrorLog<
    Args extends Pick<LoaderFunctionArgs, 'request' | 'context'>,
    Result,
  >(
    options: Pick<ControllerErrorOptions, 'kind' | 'operation' | 'includeExpectedErrors'>,
    handler: (args: Args) => Result,
  ): (args: Args) => Promise<Awaited<Result>> {
    return async (args): Promise<Awaited<Result>> => {
      try {
        return await handler(args);
      } catch (error) {
        await reportControllerError(error, {
          ...options,
          request: args.request,
          context: args.context,
        });
        throw error;
      }
    };
  }

  async function handleControllerError(error: unknown, options: ControllerErrorOptions) {
    await reportControllerError(error, options);
    // Redirect/data exceptions and cancellations retain their framework semantics.
    if (
      error instanceof Response ||
      isRouteErrorResponse(error) ||
      errorProperty(error, 'type') === 'DataWithResponseInit' ||
      options.request.signal.aborted
    )
      throw error;
    return handleServerError(error);
  }

  return { reportControllerError, withControllerErrorLog, handleControllerError };
}

export const { reportControllerError, withControllerErrorLog, handleControllerError } =
  createControllerErrorHandlers();
