import { type ActionFunctionArgs } from 'react-router';

import { MethodNotAllowedException } from '~/.server/lib/exceptions';
import { handleServerError, toJson, validateFormData } from '~/.server/lib/utils';
import { type UpdateLanguage, updateLanguageSchema } from '~/.server/schemas/language';
import { languageCookie } from '~/.server/services/cookies/cookie.service';
import type { Language } from '~/common/config';

export const languageAction = async ({ request }: ActionFunctionArgs) => {
  try {
    switch (request.method) {
      case 'POST': {
        const payload = await validateFormData<UpdateLanguage>(
          request,
          updateLanguageSchema,
        );
        const { setLanguage } = await languageCookie(request);
        return toJson(
          { language: payload.language },
          { headers: { 'Set-Cookie': setLanguage(payload.language as Language) } },
        );
      }

      default: {
        throw new MethodNotAllowedException();
      }
    }
  } catch (error) {
    return handleServerError(error);
  }
};
