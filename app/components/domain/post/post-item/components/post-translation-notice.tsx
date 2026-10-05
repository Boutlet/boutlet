import { Link } from 'react-router';

import { useUiLanguage, useUiTranslation } from '~/lib/i18n';

export function PostTranslationNotice({
  sourceLanguage,
  showOriginal,
  onToggle,
  originalHref,
}: {
  sourceLanguage?: string | null;
  showOriginal: boolean;
  onToggle: () => void;
  originalHref?: string;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  let source: string | undefined;
  try {
    if (sourceLanguage)
      source = new Intl.DisplayNames([language], {
        type: 'language',
        fallback: 'none',
      }).of(sourceLanguage.toLowerCase().split('-')[0]);
  } catch {
    /* Unknown source languages use a generic translated/original label. */
  }
  return (
    <div
      data-slot="post-translation-notice"
      data-no-post-open
      className="flex flex-wrap items-center gap-x-1.5 text-[11px] leading-4 text-muted-foreground"
    >
      <span>
        {source
          ? ui(
              showOriginal
                ? 'posts.originalFromLanguage'
                : 'posts.translatedFromLanguage',
              { language: source },
            )
          : ui(showOriginal ? 'posts.originalContent' : 'posts.translatedContent')}
      </span>
      {originalHref && !showOriginal ? (
        <Link
          to={originalHref}
          className="rounded-sm py-0.5 underline decoration-current/40 underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {ui('posts.showOriginal')}
        </Link>
      ) : (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onToggle();
          }}
          className="rounded-sm py-0.5 underline decoration-current/40 underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {ui(showOriginal ? 'posts.showTranslation' : 'posts.showOriginal')}
        </button>
      )}
    </div>
  );
}
