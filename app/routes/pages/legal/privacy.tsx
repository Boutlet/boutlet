import {
  createLegalPageLoader,
  legalPageHeaders,
} from '~/.server/controllers/legal/legal.controller';

import type { Route } from './+types/privacy';
import { LegalDocumentPage } from './components/legal-document-page';

export const loader = createLegalPageLoader('privacy');
export const headers = legalPageHeaders;

export default function PrivacyPage({ loaderData }: Route.ComponentProps) {
  return <LegalDocumentPage {...loaderData} />;
}
