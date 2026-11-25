const sourceLanguages = new Set(['en', 'ja', 'ko', 'zh', 'es', 'fr', 'de', 'ru']);
const normalizeLanguage = (value?: string | null): string | null => {
  const locale = value?.trim().toLowerCase().split('-')[0];
  return locale && sourceLanguages.has(locale) ? locale : null;
};

const BODY_LOCALIZATION_META = '__bodyLocalization';
const protectedKeys = new Set([
  BODY_LOCALIZATION_META,
  '__proto__',
  'constructor',
  'prototype',
]);
const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/** Call only after body access is authorized. Worker leases and source snapshots
 * stay private, and a cache for an older body can never accompany a new source.
 */
export function sanitizePaywallBodyI18n({
  i18nByBlockId,
  contentHash,
  structure,
  sourceLanguage,
}: {
  i18nByBlockId?: unknown;
  contentHash?: string | null;
  structure?: unknown;
  sourceLanguage?: string | null;
}): Record<string, unknown> | null {
  const cache = record(i18nByBlockId);
  const document = record(structure);
  if (!cache || !Array.isArray(document?.blocks)) return null;
  if (Object.hasOwn(cache, BODY_LOCALIZATION_META)) {
    const metadata = record(cache[BODY_LOCALIZATION_META]);
    const actualLanguage = normalizeLanguage(sourceLanguage);
    const cachedLanguage = normalizeLanguage(
      typeof metadata?.sourceLanguage === 'string' ? metadata.sourceLanguage : null,
    );
    if (
      metadata?.version !== 1 ||
      metadata.status !== 'SUCCEEDED' ||
      metadata.contentHash !== (contentHash ?? null) ||
      !cachedLanguage ||
      (actualLanguage && actualLanguage !== cachedLanguage)
    )
      return null;
  }
  // Legacy render maps have no job metadata. Keep only blocks belonging to this
  // exact body, including the existing per-field rich inline source-hash checks.
  const blockIds = new Set(
    document.blocks.flatMap((block) => {
      const id = record(block)?.id;
      return typeof id === 'string' && !protectedKeys.has(id) ? [id] : [];
    }),
  );
  const entries = Object.entries(cache).filter(
    ([id, fields]) => blockIds.has(id) && record(fields),
  );
  return entries.length ? Object.fromEntries(entries) : null;
}

/** Discard translated text on edit while preserving the section's run budget. */
export function invalidatePaywallBodyI18n(i18nByBlockId: unknown) {
  const metadata = record(record(i18nByBlockId)?.[BODY_LOCALIZATION_META]);
  const runCount = metadata?.runCount;
  return metadata?.version === 1 &&
    typeof runCount === 'number' &&
    Number.isSafeInteger(runCount) &&
    runCount > 0
    ? { [BODY_LOCALIZATION_META]: { version: 1, status: 'STALE', runCount } }
    : null;
}
