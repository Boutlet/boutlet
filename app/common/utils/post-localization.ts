import { sha256, toUtf8Bytes } from 'ethers';

/** Shared verbatim with Server. UI languages and real post source languages differ. */
export const POST_TRANSLATION_LOCALES = ['en', 'ja', 'ko'] as const;
const POST_SOURCE_LOCALES = ['en', 'es', 'fr', 'de', 'ru', 'ko', 'ja', 'zh'];
export type PostLocalizationInput = {
  lang?: string | null;
  title?: string | null;
  previewText?: string | null;
  i18n?: unknown;
  lastEditedAt?: string | Date | null;
  lastLocalizedAt?: string | Date | null;
  accessMode?: string | null;
  document?: { structure?: unknown; i18nByBlockId?: unknown } | null;
};
export type PublicLocalizationPaywall = {
  scope?: string;
  deletedAt?: string | Date | null;
  freeUnlockEnabled?: boolean;
  freeUnlockAt?: string | Date | null;
  structure?: unknown;
  i18nByBlockId?: unknown;
};
export type PostLocalization = {
  sourceLocale: string | null;
  availableLocales: string[];
  /** Proven textless public content has one URL, independent of its stored source language. */
  languageNeutral?: boolean;
};

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
export function normalizePostLocale(value?: string | null): string | null {
  if (!value || !/^[a-z]{2}(?:-[a-z0-9]{2,8})*$/i.test(value)) return null;
  const base = value.split('-')[0].toLowerCase();
  return POST_SOURCE_LOCALES.includes(base) ? base : null;
}
const stableValue = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stableValue);
  const object = record(value);
  return object
    ? Object.fromEntries(
        Object.entries(object)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, child]) => [key, stableValue(child)]),
      )
    : value;
};
export const postInlineSourceHash = (nodes: readonly unknown[]): string =>
  sha256(toUtf8Bytes(JSON.stringify(stableValue(nodes)))).slice(2);
const same = (a: unknown, b: unknown) =>
  JSON.stringify(stableValue(a)) === JSON.stringify(stableValue(b));
function validNode(value: unknown): boolean {
  const node = record(value);
  if (!node) return false;
  switch (node.type) {
    case 'text':
      return typeof node.text === 'string';
    case 'link':
      return (
        typeof node.href === 'string' &&
        Array.isArray(node.children) &&
        node.children.every(validNode)
      );
    case 'mention':
      return typeof node.handle === 'string';
    case 'br':
      return true;
    default:
      return false;
  }
}
export function extractPostInlineText(nodes: readonly unknown[]): string {
  return nodes
    .map((value) => {
      const node = record(value);
      if (node?.type === 'text') return String(node.text ?? '');
      if (node?.type === 'link' && Array.isArray(node.children))
        return extractPostInlineText(node.children);
      if (node?.type === 'mention') return `@${node.handle}`;
      if (node?.type === 'br') return '\n';
      return '';
    })
    .join('');
}
function fieldText(i18n: unknown, key: string, locale: string): string | undefined {
  const value = record(record(i18n)?.[key])?.[locale];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}
/** Rich translations are safe on SSR only after both hash and metadata validation. */
export function readPostInlineTranslation({
  i18nByBlockId,
  blockId,
  key,
  locale,
  sourceNodes,
}: {
  i18nByBlockId: unknown;
  blockId: string;
  key: string;
  locale: string;
  sourceNodes: readonly unknown[];
}): { localizedNodes?: unknown[]; plainText?: string } {
  const block = record(record(i18nByBlockId)?.[blockId]);
  const payload = record(record(block?.[`$inline:${key}`])?.[locale]);
  if (
    payload?.version === 1 &&
    Array.isArray(payload.nodes) &&
    payload.nodes.every(validNode) &&
    payload.sourceHash === postInlineSourceHash(sourceNodes) &&
    payload.nodes.length === sourceNodes.length &&
    sourceNodes.every((value, index) => {
      const source = record(value),
        localized = record((payload.nodes as unknown[])[index]);
      if (!source || !localized || source.type !== localized.type) return false;
      if (source.type !== 'text') return same(source, localized);
      const { text: sourceText, ...sourceMetadata } = source;
      const { text: localizedText, ...localizedMetadata } = localized;
      return (
        same(sourceMetadata, localizedMetadata) &&
        (record(source.marks)?.code !== true || sourceText === localizedText)
      );
    })
  )
    return { localizedNodes: payload.nodes };
  return { plainText: fieldText(block, key, locale) };
}
function translatableText(value: unknown): boolean {
  return (
    typeof value === 'string' &&
    /\p{L}/u.test(value.replace(/https?:\/\/\S+|www\.\S+|@\S+/gu, ''))
  );
}
function translatableNodes(nodes: readonly unknown[]): boolean {
  // Code, mentions, URLs and links are protected by the localization worker.
  return nodes.some((value) => {
    const node = record(value);
    return (
      node?.type === 'text' &&
      record(node.marks)?.code !== true &&
      translatableText(node.text)
    );
  });
}
const normalizeText = (value: string) => value.replace(/\s+/g, ' ').trim();
function date(value?: string | Date | null): number {
  return value instanceof Date ? value.getTime() : Date.parse(value ?? '');
}
function publiclyAccessible(paywall: PublicLocalizationPaywall, now: number): boolean {
  return (
    !paywall.deletedAt &&
    paywall.freeUnlockEnabled === true &&
    date(paywall.freeUnlockAt) <= now
  );
}
type Field = { blockId: string; key: string; nodes: unknown[]; i18n: unknown };
function fieldsForDocument(
  structure: unknown,
  i18n: unknown,
  paywalls: Record<string, PublicLocalizationPaywall>,
  now: number,
  visiting = new Set<string>(),
): Field[] {
  const document = record(structure);
  if (document?.version !== 1 || !Array.isArray(document.blocks)) return [];
  const fields: Field[] = [];
  const add = (blockId: string, key: string, nodes: unknown) => {
    if (Array.isArray(nodes) && translatableNodes(nodes))
      fields.push({ blockId, key, nodes, i18n });
  };
  for (const value of document.blocks) {
    const block = record(value);
    if (!block || typeof block.id !== 'string') continue;
    switch (block.type) {
      case 'paragraph':
      case 'heading':
      case 'quote':
        add(block.id, 'content', block.content);
        break;
      case 'image':
      case 'video':
        add(block.id, 'caption', block.caption);
        break;
      case 'list': {
        const visit = (items: unknown) => {
          if (!Array.isArray(items)) return;
          for (const value of items) {
            const item = record(value);
            if (!item) continue;
            if (typeof item.id === 'string')
              add(block.id as string, `item:${item.id}`, item.content);
            visit(item.children);
          }
        };
        visit(block.items);
        break;
      }
      case 'table':
        if (Array.isArray(block.rows))
          block.rows.forEach((row, r) => {
            const cells = record(row)?.cells;
            if (Array.isArray(cells))
              cells.forEach((cell, c) =>
                add(block.id as string, `row:${r}:cell:${c}`, record(cell)?.content),
              );
          });
        break;
      case 'paywall': {
        const key = typeof block.key === 'string' ? block.key : '';
        const paywall = paywalls[key];
        if (paywall && publiclyAccessible(paywall, now) && !visiting.has(key)) {
          visiting.add(key);
          fields.push(
            ...fieldsForDocument(
              paywall.structure,
              paywall.i18nByBlockId ?? i18n,
              paywalls,
              now,
              visiting,
            ),
          );
          visiting.delete(key);
        }
        break;
      }
      // Carousel captions, table headings/captions, cites and embed metadata are
      // not translated by the current renderer; never count them as missing prose.
      default:
        break;
    }
  }
  return fields;
}
/** URL labels and mentions are neutral; authored link labels and other prose are not. */
function languageNeutralInline(value: unknown, optional = false): boolean {
  if (optional && value === undefined) return true;
  if (!Array.isArray(value)) return false;
  return value.every((value) => {
    const node = record(value);
    if (!node) return false;
    switch (node.type) {
      case 'text':
        return typeof node.text === 'string' && !translatableText(node.text);
      case 'link':
        return typeof node.href === 'string' && languageNeutralInline(node.children);
      case 'mention':
        return typeof node.handle === 'string';
      case 'br':
        return true;
      default:
        return false;
    }
  });
}
/** Missing/unknown bodies and unpaid gates cannot prove the absence of authored prose. */
function languageNeutralDocument(
  structure: unknown,
  paywalls: Record<string, PublicLocalizationPaywall>,
  now: number,
  visiting = new Set<string>(),
): boolean {
  const document = record(structure);
  if (document?.version !== 1 || !Array.isArray(document.blocks)) return false;
  return document.blocks.every((value) => {
    const block = record(value);
    if (!block || typeof block.id !== 'string') return false;
    switch (block.type) {
      case 'paragraph':
      case 'heading':
        return languageNeutralInline(block.content);
      case 'quote':
        return languageNeutralInline(block.content) && !translatableText(block.cite);
      case 'image':
      case 'video':
        return (
          typeof block.fileId === 'string' && languageNeutralInline(block.caption, true)
        );
      case 'imageCarousel':
        // Carousel captions are retained in Markdown but deliberately hidden in post UI.
        return (
          Array.isArray(block.items) &&
          block.items.every((item) => typeof record(item)?.fileId === 'string')
        );
      case 'divider':
        return true;
      case 'list': {
        const neutralItems = (items: unknown): boolean =>
          Array.isArray(items) &&
          items.every((value) => {
            const item = record(value);
            return (
              !!item &&
              languageNeutralInline(item.content) &&
              (item.children === undefined || neutralItems(item.children))
            );
          });
        return neutralItems(block.items);
      }
      case 'table': {
        const neutralCells = (cells: unknown): boolean =>
          Array.isArray(cells) &&
          cells.every((cell) => languageNeutralInline(record(cell)?.content));
        return (
          languageNeutralInline(block.caption, true) &&
          (block.headers === undefined || neutralCells(block.headers)) &&
          Array.isArray(block.rows) &&
          block.rows.every((row) => neutralCells(record(row)?.cells))
        );
      }
      case 'code':
        // Without a prose parser, keep code containing letters conservatively language-specific.
        return typeof block.code === 'string' && !translatableText(block.code);
      case 'embed':
        // Official widgets contain external content; generated metadata is not authored post prose.
        return [
          'x',
          'youtube',
          'threads',
          'instagram',
          'google-workspace',
          'notion',
        ].includes(String(block.provider));
      case 'linkPreview':
        return (
          typeof block.url === 'string' &&
          (block.edited !== true ||
            (!translatableText(block.title) && !translatableText(block.description)))
        );
      case 'paywall': {
        if (!languageNeutralInline(block.preview, true)) return false;
        const key = typeof block.key === 'string' ? block.key : '';
        const paywall = paywalls[key];
        if (!paywall || !publiclyAccessible(paywall, now) || visiting.has(key))
          return false;
        visiting.add(key);
        const neutral = languageNeutralDocument(
          paywall.structure,
          paywalls,
          now,
          visiting,
        );
        visiting.delete(key);
        return neutral;
      }
      // Raw HTML, custom widgets and future block types require an explicit visibility policy.
      default:
        return false;
    }
  });
}
/** Eligible translations cover every public, translatable field, independent of purchases. */
export function getPostLocalization(
  post: PostLocalizationInput,
  {
    paywallsByKey = {},
    now = Date.now(),
  }: { paywallsByKey?: Record<string, PublicLocalizationPaywall>; now?: number } = {},
): PostLocalization {
  const sourceLocale = normalizePostLocale(post.lang);
  const availableLocales = sourceLocale ? [sourceLocale] : [];
  const postPaywalls = Object.values(paywallsByKey).filter(
    (paywall) => paywall.scope === 'POST' && !paywall.deletedAt,
  );
  const publicDocument =
    post.accessMode !== 'PREMIUM' ||
    (postPaywalls.length > 0 &&
      postPaywalls.every((paywall) => publiclyAccessible(paywall, now)));
  const fields = publicDocument
    ? fieldsForDocument(
        post.document?.structure,
        post.document?.i18nByBlockId,
        paywallsByKey,
        now,
      )
    : [];
  const metadata = ['title', 'previewText'].filter((key) =>
    translatableText(post[key as 'title' | 'previewText']),
  );
  if (
    publicDocument &&
    !metadata.length &&
    languageNeutralDocument(post.document?.structure, paywallsByKey, now)
  )
    return { sourceLocale, availableLocales: [], languageNeutral: true };
  const version = record(post.i18n)?.localizationVersion;
  const stale =
    (version !== undefined && (typeof version !== 'number' || version < 2)) ||
    date(post.lastEditedAt) > date(post.lastLocalizedAt);
  if (stale || (!metadata.length && !fields.length))
    return { sourceLocale, availableLocales };
  for (const locale of POST_TRANSLATION_LOCALES) {
    if (locale === sourceLocale) continue;
    const metadataComplete = metadata.every((key) => {
      const original = sourceLocale ? fieldText(post.i18n, key, sourceLocale) : undefined;
      return (
        !!fieldText(post.i18n, key, locale) &&
        (!original ||
          normalizeText(original) ===
            normalizeText(post[key as 'title' | 'previewText'] ?? ''))
      );
    });
    const documentComplete = fields.every((field) => {
      const block = record(record(field.i18n)?.[field.blockId]);
      const original = sourceLocale
        ? fieldText(block, field.key, sourceLocale)
        : undefined;
      if (
        original &&
        normalizeText(original) !== normalizeText(extractPostInlineText(field.nodes))
      )
        return false;
      const translated = readPostInlineTranslation({
        i18nByBlockId: field.i18n,
        blockId: field.blockId,
        key: field.key,
        locale,
        sourceNodes: field.nodes,
      });
      return !!translated.plainText || !!translated.localizedNodes;
    });
    if (metadataComplete && documentComplete) availableLocales.push(locale);
  }
  return { sourceLocale, availableLocales };
}

export function resolvePostLocaleRoute({
  postId,
  requestedLocale,
  preferredLocale,
  localization,
}: {
  postId: string;
  requestedLocale?: string | null;
  preferredLocale?: string | null;
  localization: PostLocalization;
}): {
  contentLocale: string | null;
  canonicalPath: string;
  notFound: boolean;
  redirect?: { status: 308 | 302; path: string };
} {
  const base = `/posts/${encodeURIComponent(postId)}`;
  const path = (locale: string | null) => (locale ? `${base}/${locale}` : base);
  const { sourceLocale, availableLocales, languageNeutral } = localization;
  const preferred = normalizePostLocale(preferredLocale);
  if (!requestedLocale && languageNeutral)
    return { contentLocale: null, canonicalPath: base, notFound: false };
  if (!requestedLocale) {
    const contentLocale =
      preferred && availableLocales.includes(preferred) ? preferred : sourceLocale;
    return { contentLocale, canonicalPath: path(contentLocale), notFound: false };
  }
  const requested = normalizePostLocale(requestedLocale);
  if (
    !requested ||
    (requested !== sourceLocale &&
      !POST_TRANSLATION_LOCALES.some((locale) => locale === requested))
  )
    return {
      contentLocale: sourceLocale,
      canonicalPath: path(sourceLocale),
      notFound: true,
    };
  if (languageNeutral)
    return {
      contentLocale: null,
      canonicalPath: base,
      notFound: false,
      redirect: { status: 302, path: base },
    };
  if (!availableLocales.includes(requested))
    return {
      contentLocale: sourceLocale,
      canonicalPath: path(sourceLocale),
      notFound: false,
      redirect: { status: 302, path: path(sourceLocale) },
    };
  return {
    contentLocale: requested,
    canonicalPath: path(requested),
    notFound: false,
    ...(requestedLocale !== requested && {
      redirect: { status: 308 as const, path: path(requested) },
    }),
  };
}
