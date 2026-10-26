import type { SafePost } from '~/common/types/data.types';
import {
  normalizePostLocale,
  type PostLocalizationInput,
} from '~/common/utils/post-localization';
import type { RenderFileCache } from '~/components/domain/post/renderer/types/post-renderer-resources.types';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';

export function localizedText(
  value: unknown,
  language: string | null,
  fallback?: string | null,
) {
  if (language && value && typeof value === 'object' && !Array.isArray(value)) {
    const translations = value as Record<string, unknown>;
    for (const locale of [language, language.toLowerCase().split('-')[0]]) {
      const text = translations[locale];
      if (typeof text === 'string' && text.trim()) return text.trim();
    }
  }
  return fallback?.trim() ?? '';
}

export function getPostPreviewText(
  post: Pick<PostLocalizationInput, 'previewText' | 'i18n' | 'lang'>,
  language: string | null,
) {
  if (!post.previewText?.trim()) return '';
  const sourceLocale = normalizePostLocale(post.lang);
  const i18n = post.i18n as { previewText?: unknown } | null;
  return localizedText(
    i18n?.previewText,
    sourceLocale && normalizePostLocale(language) === sourceLocale ? null : language,
    post.previewText,
  );
}

export function getPostArticlePreview(
  post: Pick<PostLocalizationInput, 'title' | 'previewText' | 'i18n' | 'lang'>,
  language: string | null,
) {
  const i18n = post.i18n as { title?: unknown; previewText?: unknown } | null;
  const sourceLocale = normalizePostLocale(post.lang);
  const title = localizedText(
    post.title?.trim() ? i18n?.title : null,
    sourceLocale && normalizePostLocale(language) === sourceLocale ? null : language,
    post.title,
  );
  let description = getPostPreviewText(post, language);
  // Generated previews can repeat the heading. Only strip a complete title prefix.
  if (title && description.startsWith(title)) {
    const rest = description.slice(title.length);
    if (!rest || /^[\s:：–—-]/u.test(rest)) {
      description = rest.replace(/^[\s:：–—-]+/u, '');
    }
  }
  return { title, description };
}

/** Split the displayed preview, never synthesize a title or read the full document. */
export function splitPostArticleLead(description: string) {
  const text = description.trim();
  // Use the same explicit boundaries during SSR and hydration. Locale-dependent
  // sentence segmentation can differ between server and browser ICU versions.
  const boundaries = /[.!?]+["'”’」』）)\]]*(?=\s|$)|[。！？]+["'”’」』）)\]]*|\r?\n/gu;
  for (const match of text.matchAll(boundaries)) {
    const end = match.index + match[0].length;
    const lead = text.slice(0, end).trim();
    // Dots inside URLs/decimals have no following whitespace; also keep common
    // abbreviations and numbered-list prefixes attached to their actual sentence.
    if (
      match[0] === '.' &&
      (/(?:^|\s)(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e)\.$/iu.test(lead) ||
        /(?:\b[A-Za-z]\.){2,}$/u.test(lead) ||
        /^\d+\.$/u.test(lead))
    ) {
      continue;
    }
    return { lead, remainder: text.slice(end).trim() };
  }
  // A short preview or a paragraph without punctuation stays intact.
  return { lead: text, remainder: '' };
}

export function getPostArticleThumbnail(
  post: Pick<SafePost, 'thumbnailFileId' | 'thumbnailFile'>,
  filesById?: HomePostsResources['filesById'],
) {
  const file = post.thumbnailFileId ? filesById?.[post.thumbnailFileId] : undefined;
  // The shared file map contains refreshed signatures; embedded metadata can be stale.
  const cache: RenderFileCache | null =
    file?.renderCache ?? post.thumbnailFile?.renderCache ?? null;
  const image = [
    cache?.preview,
    cache?.imageVariants?.medium,
    cache?.imageVariants?.large,
    cache?.imageVariants?.small,
    cache?.imageVariants?.xlarge,
    cache?.original,
    cache?.thumbnails?.lg,
    cache?.thumbnails?.md,
  ].find((candidate) => candidate?.url);
  const url = image?.url || file?.publicUrl;
  return url ? { url, blurhash: cache?.original?.blurhash } : null;
}
