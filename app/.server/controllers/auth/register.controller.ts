import { data, type LoaderFunctionArgs, redirect } from 'react-router';

import { getRedisJson, RedisDB } from '~/.server/db/redis/redis';
import { getRequestContext } from '~/.server/lib/request-context';
import { visitorSession } from '~/.server/services/cookies/visitor-session.service';
import { getLegalDocument } from '~/.server/services/legal/legal-documents';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import type { RegisterProvider, RegisterSession } from '~/lib/auth/register.api';

const providers = new Set<RegisterProvider>(['google', 'apple', 'naver', 'email']);

function registerSession(value: unknown): RegisterSession | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as { email?: unknown; provider?: unknown };
  if (typeof record.email !== 'string' || !record.email.trim()) return null;
  if (
    typeof record.provider !== 'string' ||
    !providers.has(record.provider as RegisterProvider)
  )
    return null;
  return {
    email: record.email,
    provider: record.provider as RegisterProvider,
  };
}

export const registerLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'registerLoader' },
  async ({ request, context }: LoaderFunctionArgs) => {
    const ctx = getRequestContext(context);
    const { getSession } = await visitorSession(request);
    const session = getSession();
    if (!session) return redirect('/');

    const stored = await getRedisJson(`register:${session.id}`, RedisDB.SESSION);
    const registration = registerSession(stored);
    if (!registration) return redirect('/');

    const { legal } = await ctx.localize('common');
    const language = ctx.getLanguage();
    return data(
      {
        registration,
        terms: {
          title: legal.terms,
          content: getLegalDocument('terms', language).content,
        },
        privacy: {
          title: legal.privacy,
          content: getLegalDocument('privacy', language).content,
        },
      },
      {
        headers: {
          'Cache-Control': 'private, no-store',
          Vary: 'Cookie, Accept-Language',
        },
      },
    );
  },
);
