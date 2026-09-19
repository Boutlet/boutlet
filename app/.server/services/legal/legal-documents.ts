import privacyEn from '../../../../public/docs/privacy.en.md?raw';
import privacyKo from '../../../../public/docs/privacy.ko.md?raw';
import termsEn from '../../../../public/docs/terms.en.md?raw';
import termsKo from '../../../../public/docs/terms.ko.md?raw';

const documents = {
  terms: { en: termsEn, ko: termsKo },
  privacy: { en: privacyEn, ko: privacyKo },
};

export type LegalDocumentKind = keyof typeof documents;

/** Raw imports keep public/docs as the source in both development and production. */
export function getLegalDocument(kind: LegalDocumentKind, language: string) {
  const lang = language.toLowerCase().split('-')[0] === 'en' ? 'en' : 'ko';
  return { language: lang, content: documents[kind][lang] };
}
