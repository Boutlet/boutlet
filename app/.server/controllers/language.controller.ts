import { type ActionFunctionArgs } from 'react-router';

import { type UpdateLanguage, updateLanguageSchema } from '~/.server/schemas/language';
import type { Language } from '~/common/config';

import { MethodNotAllowedException } from '../lib/exceptions';
import { toJson, validateFormData } from '../lib/utils';
import { languageCookie } from '../services/cookie.service';

export const languageAction = async ({ request }: ActionFunctionArgs) => {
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
};
