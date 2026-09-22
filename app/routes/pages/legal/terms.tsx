import {
  createLegalPageLoader,
  legalPageHeaders,
} from '~/.server/controllers/legal/legal.controller';
import { pageSeoRouteHandle } from '~/components/page-seo';
import { buildPageJsonLd, jsonLdMeta } from '~/lib/seo/json-ld';

import type { Route } from './+types/terms';
import { LegalDocumentPage } from './components/legal-document-page';

export const handle = pageSeoRouteHandle;
export const meta: Route.MetaFunction = ({ loaderData, error }) => {
  if (error || !loaderData) return [];
  return jsonLdMeta(
    buildPageJsonLd({
      url: loaderData.canonicalUrl,
      name: loaderData.title,
      description: loaderData.description,
      language: loaderData.language,
    }),
  );
};

export const loader = createLegalPageLoader('terms');
export const headers = legalPageHeaders;

export default function TermsPage({ loaderData }: Route.ComponentProps) {
  return <LegalDocumentPage {...loaderData} />;
}
