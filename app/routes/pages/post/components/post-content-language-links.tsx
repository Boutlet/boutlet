import { Link } from 'react-router';

import { normalizePostLocale } from '~/common/utils/post-localization';
import { Button } from '~/components/ui/primitives/button';
import { uiLanguage, useUiLanguage, useUiTranslation } from '~/lib/i18n';

const nativeLabels: Record<string, string> = {
  en: 'English',
  ja: '日本語',
  ko: '한국어',
};

export type PostContentLanguageLinksProps = {
  postId: string;
  contentLanguage: string | null;
  availableLocales: readonly string[];
};

/** Content links change only the post URL; site UI preferences remain untouched. */
export function PostContentLanguageLinks({
  postId,
  contentLanguage,
  availableLocales,
}: PostContentLanguageLinksProps) {
  const ui = useUiTranslation();
  const language = uiLanguage(useUiLanguage());
  const locales = [
    ...new Set(availableLocales.map(normalizePostLocale).filter(Boolean)),
  ] as string[];
  if (locales.length < 2) return null;
  const currentLocale = normalizePostLocale(contentLanguage);
  const displayNames = new Intl.DisplayNames([language], { type: 'language' });

  return (
    <nav
      data-slot="post-content-language-links"
      aria-label={ui('posts.contentLanguage')}
      lang={language}
      className="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-muted-foreground"
    >
      <span className="mr-1">{ui('posts.contentLanguage')}</span>
      {locales.map((locale) => (
        <Button
          key={locale}
          nativeButton={false}
          render={<Link to={`/posts/${encodeURIComponent(postId)}/${locale}`} />}
          appearance={locale === currentLocale ? 'soft' : 'ghost'}
          tone="neutral"
          size="xs"
          lang={nativeLabels[locale] ? locale : undefined}
          aria-current={locale === currentLocale ? 'page' : undefined}
        >
          {nativeLabels[locale] ?? displayNames.of(locale) ?? locale}
        </Button>
      ))}
    </nav>
  );
}
