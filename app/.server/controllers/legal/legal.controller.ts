import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import {
  getLegalDocument,
  type LegalDocumentKind,
} from '~/.server/services/legal/legal-documents';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import { BOUTLET_SITE_ORIGIN } from '~/lib/seo/constants';

export const legalPageHeaders = () => ({
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Accept-Language',
});

export const createLegalPageLoader = (kind: LegalDocumentKind) =>
  withControllerErrorLog(
    { kind: 'loader', operation: `${kind}Loader` },
    async ({ context }: LoaderFunctionArgs) => {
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
