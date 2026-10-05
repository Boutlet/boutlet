import { data, type LoaderFunctionArgs, redirect } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import {
  getLegalDocument,
  type LegalDocumentKind,
} from '~/.server/services/legal/legal-documents';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import { resolveLegalLanguagePath } from '~/lib/i18n/legal-path';
import { BOUTLET_SITE_ORIGIN } from '~/lib/seo/constants';

export const legalPageHeaders = () => ({
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Accept-Language',
});

export const createLegalPageLoader = (kind: LegalDocumentKind) =>
  withControllerErrorLog(
    { kind: 'loader', operation: `${kind}Loader` },
    async ({ context, params, request }: LoaderFunctionArgs) => {
      const route = resolveLegalLanguagePath(kind, params.langOrSlug);
      if (route.notFound) throw new Response('Not Found', { status: 404 });
      if (route.redirectPath) {
        throw redirect(`${route.redirectPath}${new URL(request.url).search}`, 308);
      }
      const ctx = getRequestContext(context);
      const { legal } = await ctx.localize('common');
      const document = getLegalDocument(kind, ctx.getLanguage());
      return data(
        {
          ...document,
          canonicalUrl: `${BOUTLET_SITE_ORIGIN}/${kind}/${document.language}`,
          alternateUrls: [
            { hrefLang: 'en', href: `${BOUTLET_SITE_ORIGIN}/${kind}/en` },
            { hrefLang: 'ja', href: `${BOUTLET_SITE_ORIGIN}/${kind}/ja` },
            { hrefLang: 'ko', href: `${BOUTLET_SITE_ORIGIN}/${kind}/ko` },
            { hrefLang: 'x-default', href: `${BOUTLET_SITE_ORIGIN}/${kind}` },
          ],
          title: legal[kind],
          description:
            kind === 'terms' ? legal.termsDescription : legal.privacyDescription,
          backLabel: legal.back,
        },
        { headers: legalPageHeaders() },
      );
    },
  );
