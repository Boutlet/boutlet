import type { LoaderFunctionArgs } from 'react-router';

import { listAllDocs } from '~/.server/services/docs/docs.service';
import {
  buildDocsSitemap,
  docsSitemapResponse,
} from '~/.server/services/docs/docs-sitemap';

let sitemap: ReturnType<typeof buildDocsSitemap>;

/** Public resource route: no document shell, account data, or language negotiation. */
export function loader({ request }: LoaderFunctionArgs) {
  sitemap ??= buildDocsSitemap(listAllDocs());
  return docsSitemapResponse(request, sitemap);
}
