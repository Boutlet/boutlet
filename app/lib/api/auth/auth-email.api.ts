import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

type EmailAuthLang = 'en' | 'ja' | 'ko';

interface AuthEmailArgs {
  email: string;
  finalRedirect?: string;
  lang?: EmailAuthLang;
}

export async function authEmail(args: AuthEmailArgs) {
  return safeFetch<{ ok: boolean }, HandledError>('/auth/email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(args),
  });
}
