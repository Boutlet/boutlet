import { createUiTranslator, uiLanguage } from '~/lib/i18n/translate';
import { type PublicUserProfile, userProfilePath } from '~/lib/users/user-profile.types';

import { BOUTLET_SITE_ORIGIN } from './constants';
import { buildPageJsonLd } from './json-ld';

export function buildProfileSeoData(author: PublicUserProfile, language: string) {
  const locale = uiLanguage(language);
  const ui = createUiTranslator(locale);
  const url = `${BOUTLET_SITE_ORIGIN}${userProfilePath(author.handle)}`;
  const name = author.displayName || author.handle;
  const title = `${name} (@${author.handle}) | Boutlet`;
  const profile = locale === 'en' ? `${name} (@${author.handle})` : name;
  const description = author.bio || ui('profile.profileDescription', { profile });
  const person = {
    '@type': 'Person',
    '@id': `${url}#person`,
    name,
    alternateName: `@${author.handle}`,
    url,
    ...(author.bio ? { description: author.bio } : {}),
  };
  return {
    title,
    description,
    canonicalUrl: url,
    locale,
    jsonLd: buildPageJsonLd({
      url,
      name: title,
      description,
      language: locale,
      type: 'ProfilePage',
      mainEntity: { '@id': person['@id'] },
      nodes: [person],
    }),
  };
}
