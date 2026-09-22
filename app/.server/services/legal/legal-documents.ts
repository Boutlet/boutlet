import { uiLanguage } from '~/lib/i18n/translate';

import privacyEn from '../../../../public/docs/privacy.en.md?raw';
import privacyJa from '../../../../public/docs/privacy.ja.md?raw';
import privacyKo from '../../../../public/docs/privacy.ko.md?raw';
import termsEn from '../../../../public/docs/terms.en.md?raw';
import termsJa from '../../../../public/docs/terms.ja.md?raw';
import termsKo from '../../../../public/docs/terms.ko.md?raw';

const documents = {
  terms: { en: termsEn, ja: termsJa, ko: termsKo },
  privacy: { en: privacyEn, ja: privacyJa, ko: privacyKo },
};

export type LegalDocumentKind = keyof typeof documents;

/** Raw imports keep public/docs as the source in both development and production. */
export function getLegalDocument(kind: LegalDocumentKind, language: string) {
  const lang = uiLanguage(language);
  return { language: lang, content: documents[kind][lang] };
}
