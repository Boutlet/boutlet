import { sha256, toUtf8Bytes } from 'ethers';

import { sanitizePaywallBodyI18n } from './paywall-body-localization';

type ObjectValue = Record<string, unknown>;
type PublicPaywall = {
  scope?: string;
  deletedAt?: string | Date | null;
  freeUnlockEnabled?: boolean;
  freeUnlockAt?: string | Date | null;
  structure?: unknown;
  i18nByBlockId?: unknown;
  contentHash?: string | null;
};
/** Structural input shared with Server/Web's PostLocalizationInput. */
export type PostLocalizationSeoInput = {
  lang?: string | null;
  title?: string | null;
  previewText?: string | null;
  accessMode?: string | null;
  i18n?: unknown;
  document?: { structure?: unknown; i18nByBlockId?: unknown } | null;
};
type PublicOptions = { paywallsByKey?: Record<string, PublicPaywall>; now?: number };
type LocaleMetadata = { fingerprint: string; modifiedAt?: string };
export type PostLocalizationSeoMetadata = {
  version: 1;
  sourceHash: string;
  locales: Record<string, LocaleMetadata>;
};

const object = (value: unknown): ObjectValue | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as ObjectValue)
    : null;
const normalized = (value: unknown) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
const stable = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stable);
  const entries = object(value);
  return entries
    ? Object.fromEntries(
        Object.keys(entries)
          .sort((a, b) => a.localeCompare(b))
          .map((key) => [key, stable(entries[key])]),
      )
    : value;
};
const hash = (value: unknown): string =>
  sha256(toUtf8Bytes(JSON.stringify(stable(value)))).slice(2);
const date = (value: unknown): number =>
  value instanceof Date
    ? value.getTime()
    : typeof value === 'string'
      ? Date.parse(value)
      : NaN;
const localeValue = (i18n: unknown, key: string, locale: string): string | undefined => {
  const value = object(object(i18n)?.[key])?.[locale];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
};
const inlineText = (nodes: unknown[]): string =>
  nodes
    .map((value) => {
      const node = object(value);
      if (node?.type === 'text') return typeof node.text === 'string' ? node.text : '';
      if (node?.type === 'link' && Array.isArray(node.children))
        return inlineText(node.children);
      if (node?.type === 'mention') return `@${node.handle}`;
      return node?.type === 'br' ? '\n' : '';
    })
    .join('');
const validNodes = (nodes: unknown[]): boolean =>
  nodes.every((value) => {
    const node = object(value);
    if (!node) return false;
    if (node.type === 'text') return typeof node.text === 'string';
    if (node.type === 'mention') return typeof node.handle === 'string';
    if (node.type === 'br') return true;
    return (
      node.type === 'link' &&
      typeof node.href === 'string' &&
      Array.isArray(node.children) &&
      validNodes(node.children)
    );
  });
const matchingNodes = (source: unknown[], translated: unknown[]): boolean =>
  source.length === translated.length &&
  source.every((value, index) => {
    const left = object(value),
      right = object(translated[index]);
    if (!left || !right || left.type !== right.type) return false;
    if (left.type === 'text') {
      const { text: sourceText, ...sourceMetadata } = left;
      const { text: translatedText, ...translatedMetadata } = right;
      return (
        hash(sourceMetadata) === hash(translatedMetadata) &&
        (object(left.marks)?.code !== true || sourceText === translatedText)
      );
    }
    if (left.type === 'link') {
      const { children: sourceChildren, ...sourceMetadata } = left;
      const { children: translatedChildren, ...translatedMetadata } = right;
      return (
        hash(sourceMetadata) === hash(translatedMetadata) &&
        Array.isArray(sourceChildren) &&
        Array.isArray(translatedChildren) &&
        matchingNodes(sourceChildren, translatedChildren)
      );
    }
    return hash(left) === hash(right);
  });

/** Resolve the same rich/plain fallback used by the public text renderer. */
function fieldText(
  i18n: unknown,
  blockId: string,
  key: string,
  nodes: unknown[],
  locale?: string,
) {
  if (!locale || (nodes.length === 1 && object(nodes[0])?.type === 'mention'))
    return inlineText(nodes);
  const block = object(object(i18n)?.[blockId]);
  const payload = object(object(block?.[`$inline:${key}`])?.[locale]);
  if (
    payload?.version === 1 &&
    payload.sourceHash === hash(nodes) &&
    Array.isArray(payload.nodes) &&
    validNodes(payload.nodes) &&
    matchingNodes(nodes, payload.nodes)
  )
    return inlineText(payload.nodes);
  return localeValue(block, key, locale) ?? inlineText(nodes);
}

const publicPaywall = (paywall: PublicPaywall, now: number) =>
  !paywall.deletedAt &&
  paywall.freeUnlockEnabled === true &&
  date(paywall.freeUnlockAt) <= now;

/** Public SEO text only: no IDs, layout, media addresses, hidden carousel captions or paid body. */
function projection(
  post: PostLocalizationSeoInput,
  locale: string | undefined,
  options: PublicOptions,
) {
  if (!['FREE', 'BLOCK_PAYWALL', 'PREMIUM'].includes(post.accessMode ?? ''))
    return undefined;
  const now = options.now ?? Date.now();
  const paywalls = options.paywallsByKey ?? {};
  const postGates = Object.values(paywalls).filter(
    (gate) => gate.scope === 'POST' && !gate.deletedAt,
  );
  const publicDocument =
    post.accessMode !== 'PREMIUM' ||
    (postGates.length > 0 && postGates.every((gate) => publicPaywall(gate, now)));
  const parts: string[] = [];
  const visiting = new Set<string>();
  const visit = (structure: unknown, i18n: unknown): boolean => {
    const document = object(structure);
    if (document?.version !== 1 || !Array.isArray(document.blocks)) return false;
    const add = (block: ObjectValue, key: string, nodes: unknown) => {
      if (Array.isArray(nodes))
        parts.push(fieldText(i18n, String(block.id), key, nodes, locale));
    };
    for (const value of document.blocks) {
      const block = object(value);
      if (!block) return false;
      switch (block.type) {
        case 'paragraph':
        case 'heading':
        case 'quote':
          add(block, 'content', block.content);
          if (block.type === 'quote' && typeof block.cite === 'string')
            parts.push(block.cite);
          break;
        case 'image':
        case 'video':
          add(block, 'caption', block.caption);
          break;
        case 'list': {
          const items = (values: unknown) => {
            if (!Array.isArray(values)) return;
            for (const value of values) {
              const item = object(value);
              if (!item) continue;
              add(block, `item:${item.id}`, item.content);
              items(item.children);
            }
          };
          items(block.items);
          break;
        }
        case 'table':
          if (Array.isArray(block.headers))
            for (const cell of block.headers) {
              const nodes = object(cell)?.content;
              if (Array.isArray(nodes)) parts.push(inlineText(nodes));
            }
          if (Array.isArray(block.rows))
            block.rows.forEach((row, rowIndex) => {
              const cells = object(row)?.cells;
              if (Array.isArray(cells))
                cells.forEach((cell, cellIndex) =>
                  add(block, `row:${rowIndex}:cell:${cellIndex}`, object(cell)?.content),
                );
            });
          if (Array.isArray(block.caption)) parts.push(inlineText(block.caption));
          break;
        case 'code':
          if (typeof block.code === 'string') parts.push(block.code);
          break;
        case 'paywall': {
          const key = typeof block.key === 'string' ? block.key : '';
          const gate = paywalls[key];
          if (gate && publicPaywall(gate, now) && !visiting.has(key)) {
            visiting.add(key);
            if (
              !visit(
                gate.structure,
                sanitizePaywallBodyI18n({ ...gate, sourceLanguage: post.lang }),
              )
            )
              return false;
            visiting.delete(key);
          }
          break;
        }
        case 'cryptoTicker':
          // Current quotes and localized asset names are not authored article text.
          break;
        // These widgets supply no first-party public article text in the SEO renderer.
        default:
          break;
      }
    }
    return true;
  };
  if (publicDocument && !visit(post.document?.structure, post.document?.i18nByBlockId))
    return undefined;
  return {
    title: normalized(
      post.title
        ? ((locale ? localeValue(post.i18n, 'title', locale) : undefined) ?? post.title)
        : '',
    ),
    preview: normalized(
      publicDocument && post.previewText
        ? ((locale ? localeValue(post.i18n, 'previewText', locale) : undefined) ??
            post.previewText)
        : '',
    ),
    body: normalized(parts.join('\n')),
  };
}

function metadata(value: unknown): PostLocalizationSeoMetadata | undefined {
  const entry = object(value);
  if (
    entry?.version !== 1 ||
    typeof entry.sourceHash !== 'string' ||
    !/^[a-f\d]{64}$/.test(entry.sourceHash) ||
    !object(entry.locales)
  )
    return undefined;
  return entry as unknown as PostLocalizationSeoMetadata;
}
const entryFor = (value: unknown, locale: string): LocaleMetadata | undefined => {
  const entry = object(metadata(value)?.locales[locale]);
  return entry &&
    typeof entry.fingerprint === 'string' &&
    /^[a-f\d]{64}$/.test(entry.fingerprint)
    ? (entry as unknown as LocaleMetadata)
    : undefined;
};
const hasLocaleTranslation = (
  post: PostLocalizationSeoInput,
  locale: string,
): boolean => {
  if (
    localeValue(post.i18n, 'title', locale) ||
    localeValue(post.i18n, 'previewText', locale)
  )
    return true;
  const blocks = object(post.document?.i18nByBlockId);
  return (
    !!blocks &&
    Object.values(blocks).some((value) => {
      const block = object(value);
      return (
        !!block &&
        Object.values(block).some((value) => {
          const translated = object(value)?.[locale];
          return typeof translated === 'string'
            ? !!translated.trim()
            : Array.isArray(object(translated)?.nodes);
        })
      );
    })
  );
};
const currentSourceHash = (
  post: PostLocalizationSeoInput,
  options: PublicOptions,
): string | undefined => {
  const source = projection(post, undefined, options);
  return source
    ? hash({ sourceLocale: String(post.lang ?? '').toLowerCase(), ...source })
    : undefined;
};
const fingerprint = (
  post: PostLocalizationSeoInput,
  locale: string,
  options: PublicOptions,
): string | undefined => {
  const value = projection(post, locale, options);
  return value ? hash({ locale, ...value }) : undefined;
};

/** Completion/access eligibility remains the caller's public localization policy. */
export function getPostLocalizationSeoModifiedAt(
  post: PostLocalizationSeoInput,
  locale: string,
  options: PublicOptions = {},
): string | undefined {
  if (
    !['en', 'ko', 'ja'].includes(locale) ||
    locale === String(post.lang ?? '').toLowerCase()
  )
    return undefined;
  const value = metadata(object(post.i18n)?.localizationSeo);
  const entry = entryFor(value, locale);
  const now = options.now ?? Date.now();
  if (
    !value ||
    !entry ||
    value.sourceHash !== currentSourceHash(post, options) ||
    entry.fingerprint !== fingerprint(post, locale, options) ||
    !Number.isFinite(date(entry.modifiedAt)) ||
    date(entry.modifiedAt) > now
  )
    return undefined;
  return new Date(date(entry.modifiedAt)).toISOString();
}

/** Build JSON-only provenance; an unknown historical date is deliberately left absent. */
export function buildPostLocalizationSeoMetadata({
  post,
  nextI18n,
  nextI18nByBlockId,
  generatedLocales,
  replay = false,
  replayMetadata,
  paywallsByKey,
  now = Date.now(),
}: {
  post: PostLocalizationSeoInput;
  nextI18n: unknown;
  nextI18nByBlockId: unknown;
  generatedLocales: readonly string[];
  replay?: boolean;
  replayMetadata?: unknown;
  paywallsByKey?: Record<string, PublicPaywall>;
  now?: number;
}): PostLocalizationSeoMetadata | undefined {
  const options = { paywallsByKey, now };
  const sourceHash = currentSourceHash(post, options);
  if (!sourceHash || !Number.isFinite(now)) return undefined;
  const next: PostLocalizationSeoInput = {
    ...post,
    i18n: nextI18n,
    document: post.document
      ? { ...post.document, i18nByBlockId: nextI18nByBlockId }
      : post.document,
  };
  const oldMetadata = metadata(object(post.i18n)?.localizationSeo);
  const cachedMetadata = metadata(replayMetadata);
  const sourceLocale = String(post.lang ?? '').toLowerCase();
  const locales: Record<string, LocaleMetadata> = {};
  for (const locale of ['en', 'ko', 'ja']) {
    if (locale === sourceLocale) continue;
    const nextFingerprint = fingerprint(next, locale, options);
    if (!nextFingerprint) continue;
    const cached =
      cachedMetadata?.sourceHash === sourceHash
        ? entryFor(cachedMetadata, locale)
        : undefined;
    const previous = entryFor(oldMetadata, locale);
    const dateCandidate =
      cached?.fingerprint === nextFingerprint
        ? cached.modifiedAt
        : previous?.fingerprint === nextFingerprint
          ? previous.modifiedAt
          : undefined;
    let modifiedAt =
      Number.isFinite(date(dateCandidate)) && date(dateCandidate) <= now
        ? new Date(date(dateCandidate)).toISOString()
        : undefined;
    if (!modifiedAt && !replay && generatedLocales.includes(locale)) {
      const hadLocale = oldMetadata ? !!previous : hasLocaleTranslation(post, locale);
      const previousFingerprint =
        previous?.fingerprint ??
        (hadLocale ? fingerprint(post, locale, options) : undefined);
      // Same historical payload without provenance must not acquire an invented date.
      if (!hadLocale || previousFingerprint !== nextFingerprint)
        modifiedAt = new Date(now).toISOString();
    }
    locales[locale] = { fingerprint: nextFingerprint, ...(modifiedAt && { modifiedAt }) };
  }
  return { version: 1, sourceHash, locales };
}
