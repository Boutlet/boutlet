import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import {
  getLegalDocument,
  type LegalDocumentKind,
} from '~/.server/services/legal/legal-documents';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';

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
      return data(
        {
          ...getLegalDocument(kind, ctx.getLanguage()),
          title: legal[kind],
          description:
            kind === 'terms' ? legal.termsDescription : legal.privacyDescription,
          backLabel: legal.back,
        },
        { headers: legalPageHeaders() },
      );
    },
  );
