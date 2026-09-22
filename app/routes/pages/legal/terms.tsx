import {
  createLegalPageLoader,
  legalPageHeaders,
} from '~/.server/controllers/legal/legal.controller';
import { pageSeoRouteHandle } from '~/components/page-seo';

import type { Route } from './+types/terms';
import { LegalDocumentPage } from './components/legal-document-page';

export const handle = pageSeoRouteHandle;
export const loader = createLegalPageLoader('terms');
export const headers = legalPageHeaders;

export default function TermsPage({ loaderData }: Route.ComponentProps) {
  return <LegalDocumentPage {...loaderData} />;
}
