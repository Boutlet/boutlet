/** Shared public contract. Choice labels are display data; IDs/keys/hashes drive decisions. */
export type ChoiceRewardPolicy = {
  version: 1;
  mode: 'NEUTRAL' | 'WINNER_ONLY' | 'WEIGHTED' | 'EQUAL';
  weightsBps?: Record<string, number>;
  unresolved: 'QUALITY' | 'EQUAL' | 'HOLD';
};
export type ChoiceOption = {
  id: string;
  key: string;
  label: string;
  description: string | null;
  displayOrder: number;
  i18n?: unknown;
  lang?: string;
};
export type ChoiceResolution = {
  id: string;
  status: 'PROVISIONAL' | 'FINAL';
  outcome: 'RESOLVED' | 'NO_CONCLUSION' | 'NO_MATCH' | 'UNAVAILABLE';
  optionId: string | null;
  optionKey: string | null;
  rationale: string | null;
  publishedAt: string | null;
  i18n?: unknown;
  lang?: string;
};
export type ChoiceContext = {
  versionId: string;
  configHash: string;
  ownerKey: string;
  scope: 'BOUT' | 'MISSION';
  targetId: string;
  prompt: string | null;
  selectionRequired: boolean;
  resolutionMode: 'NONE' | 'MANUAL';
  resolutionDeadlineAt: string | null;
  resolutionCriteria: string | null;
  options: ChoiceOption[];
  i18n?: unknown;
  lang?: string;
  selectedOptionId: string | null;
  resolution: ChoiceResolution | null;
  rewardPolicy?: ChoiceRewardPolicy | null;
};
export type ChoiceDraftContext = {
  versionId: string;
  configHash: string;
  ownerKey: string;
  selectedOptionId: string | null;
};

const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
const invalid = (message = 'choice-policy-invalid'): never => {
  throw new Error(message);
};
const identifier = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(value);
export function choiceOwnerKey(scope: 'BOUT' | 'MISSION', targetId: string): string {
  if (!['BOUT', 'MISSION'].includes(scope) || !identifier(targetId))
    return invalid('choice-target-invalid');
  return `${scope}:${targetId}`;
}

/** Null is the existing score-based contract. Malformed policies never become neutral. */
export function parseChoiceRewardPolicy(value: unknown): ChoiceRewardPolicy | null {
  if (value == null) return null;
  const policy = record(value);
  if (
    !policy ||
    policy.version !== 1 ||
    !['NEUTRAL', 'WINNER_ONLY', 'WEIGHTED', 'EQUAL'].includes(String(policy.mode)) ||
    !['QUALITY', 'EQUAL', 'HOLD'].includes(String(policy.unresolved)) ||
    Object.keys(policy).some(
      (key) => !['version', 'mode', 'weightsBps', 'unresolved'].includes(key),
    )
  )
    return invalid();
  let weightsBps: Record<string, number> | undefined;
  if (policy.mode === 'WEIGHTED') {
    const weights = record(policy.weightsBps);
    if (!weights || Object.keys(weights).length < 2 || Object.keys(weights).length > 5)
      return invalid();
    weightsBps = Object.create(null) as Record<string, number>;
    for (const [key, value] of Object.entries(weights)) {
      if (
        !/^[A-Za-z0-9_-]{1,80}$/.test(key) ||
        typeof value !== 'number' ||
        !Number.isInteger(value) ||
        value < 0 ||
        value > 10000
      )
        return invalid();
      weightsBps[key] = value;
    }
    if (!Object.values(weightsBps).some((weight) => weight > 0)) return invalid();
  } else if (policy.weightsBps !== undefined) return invalid();
  return {
    version: 1,
    mode: policy.mode as ChoiceRewardPolicy['mode'],
    unresolved: policy.unresolved as ChoiceRewardPolicy['unresolved'],
    ...(weightsBps ? { weightsBps } : {}),
  };
}

/** Publication guard, not a cross-row DB CHECK: validate while holding the version owner lock. */
export function validateChoiceOptions(
  options: readonly {
    id?: string;
    key: string;
    label: string;
    description?: string | null;
  }[],
): void {
  if (!Array.isArray(options) || options.length < 2 || options.length > 5)
    return invalid('choice-options-invalid');
  const keys = new Set<string>();
  const ids = new Set<string>();
  const labels = new Set<string>();
  for (const option of options) {
    if (
      !option ||
      typeof option.key !== 'string' ||
      !/^[A-Za-z0-9_-]{1,80}$/.test(option.key) ||
      keys.has(option.key) ||
      typeof option.label !== 'string' ||
      !option.label.trim() ||
      option.label.length > 160 ||
      labels.has(option.label.trim().toLocaleLowerCase('en')) ||
      (option.id !== undefined && (!identifier(option.id) || ids.has(option.id))) ||
      (option.description != null &&
        (typeof option.description !== 'string' || option.description.length > 3000))
    )
      return invalid('choice-options-invalid');
    keys.add(option.key);
    labels.add(option.label.trim().toLocaleLowerCase('en'));
    if (option.id) ids.add(option.id);
  }
}

export function validateChoiceRewardPolicyForOptions(
  policy: ChoiceRewardPolicy | null,
  options: readonly { key: string }[],
  resolutionMode: 'NONE' | 'MANUAL',
): void {
  if (!policy) return;
  if (policy.mode === 'WINNER_ONLY' && resolutionMode !== 'MANUAL') return invalid();
  if (
    policy.mode === 'WEIGHTED' &&
    (Object.keys(policy.weightsBps ?? {}).length !== options.length ||
      options.some((option) => !Object.hasOwn(policy.weightsBps ?? {}, option.key)))
  )
    return invalid();
}

/** Quality is evaluated independently. Null factor means WAIT/HOLD, never zero or a free pass. */
export function choicePolicyFactor(
  policy: ChoiceRewardPolicy | null,
  selectedKey: string | null,
  resolution: Pick<ChoiceResolution, 'status' | 'outcome' | 'optionKey'> | null,
  finalOnly = false,
): { factorBps: number | null; equal: boolean; reason: string } {
  if (!policy || policy.mode === 'NEUTRAL')
    return { factorBps: 10000, equal: false, reason: 'CHOICE_NEUTRAL' };
  if (policy.mode === 'EQUAL')
    return { factorBps: 10000, equal: true, reason: 'CHOICE_EQUAL' };
  if (!selectedKey) return invalid('choice-selection-required');
  if (policy.mode === 'WEIGHTED') {
    const factor = policy.weightsBps?.[selectedKey];
    if (!Number.isInteger(factor) || factor! < 0 || factor! > 10000) return invalid();
    return { factorBps: factor!, equal: false, reason: 'CHOICE_WEIGHT' };
  }
  if (!resolution || (finalOnly && resolution.status !== 'FINAL'))
    return { factorBps: null, equal: false, reason: 'CHOICE_RESULT_PENDING' };
  if (resolution.outcome === 'RESOLVED') {
    if (!resolution.optionKey) return invalid('choice-resolution-invalid');
    const match = resolution.optionKey === selectedKey;
    return {
      factorBps: match ? 10000 : 0,
      equal: false,
      reason: match ? 'CHOICE_MATCH' : 'CHOICE_MISMATCH',
    };
  }
  if (policy.unresolved === 'HOLD')
    return { factorBps: null, equal: false, reason: 'CHOICE_UNRESOLVED_HOLD' };
  return {
    factorBps: 10000,
    equal: policy.unresolved === 'EQUAL',
    reason: `CHOICE_FALLBACK_${policy.unresolved}`,
  };
}

function iso(value: unknown): string | null {
  if (typeof value !== 'string' && !(value instanceof Date)) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}
function translations(value: unknown, fields: string[]): unknown {
  const result: Record<string, Partial<Record<'en' | 'ja' | 'ko', string>>> = {};
  const source = record(value);
  for (const field of fields) {
    const input = record(source?.[field]);
    const text: Partial<Record<'en' | 'ja' | 'ko', string>> = {};
    for (const lang of ['en', 'ja', 'ko'] as const) {
      const translated = input?.[lang];
      if (
        typeof translated === 'string' &&
        translated.trim() &&
        translated.length <=
          (['resolutionCriteria', 'rationale'].includes(field) ? 20000 : 6000)
      )
        text[lang] = translated;
    }
    if (Object.keys(text).length) result[field] = text;
  }
  return Object.keys(result).length ? result : undefined;
}

/** Public allowlist: never leak raw observations, reviewer identity or unpublished result drafts. */
export function publicChoiceContext(
  value: unknown,
  selectedOptionId: string | null = null,
  rewardPolicy: ChoiceRewardPolicy | null = null,
  now = new Date(),
): ChoiceContext | null {
  const row = record(value);
  const publishedAt = iso(row?.publishedAt);
  if (!row || !publishedAt || new Date(publishedAt) > now) return null;
  if (
    !identifier(row.id) ||
    typeof row.configHash !== 'string' ||
    !/^[a-f0-9]{64}$/i.test(row.configHash) ||
    !['BOUT', 'MISSION'].includes(String(row.scope)) ||
    !identifier(row.targetId) ||
    row.ownerKey !== choiceOwnerKey(row.scope as 'BOUT' | 'MISSION', row.targetId) ||
    !Array.isArray(row.options)
  )
    return null;
  const options: ChoiceOption[] = row.options.map((item) => {
    const option = record(item) ?? {};
    return {
      id: String(option.id ?? ''),
      key: String(option.key ?? ''),
      label: String(option.label ?? ''),
      description: typeof option.description === 'string' ? option.description : null,
      displayOrder: Number(option.displayOrder ?? 0),
      ...(translations(option.i18n, ['label', 'description'])
        ? { i18n: translations(option.i18n, ['label', 'description']) }
        : {}),
      ...(typeof option.lang === 'string' ? { lang: option.lang } : {}),
    };
  });
  try {
    validateChoiceOptions(options);
    validateChoiceRewardPolicyForOptions(
      rewardPolicy,
      options,
      row.resolutionMode as 'NONE' | 'MANUAL',
    );
  } catch {
    return null;
  }
  if (
    selectedOptionId !== null &&
    !options.some((option) => option.id === selectedOptionId)
  )
    return null;
  options.sort((a, b) => a.displayOrder - b.displayOrder || a.id.localeCompare(b.id));
  const results = Array.isArray(row.resolutions) ? row.resolutions : [];
  const visible = results
    .map(record)
    .filter((item): item is Record<string, unknown> => {
      const at = iso(item?.publishedAt);
      return !!item && !!at && new Date(at) <= now;
    })
    .sort((a, b) => Number(b.version ?? 0) - Number(a.version ?? 0));
  const latest = visible[0];
  let resolution: ChoiceResolution | null = null;
  if (
    latest &&
    !latest.invalidatedAt &&
    ['PROVISIONAL', 'FINAL'].includes(String(latest.status)) &&
    ['RESOLVED', 'NO_CONCLUSION', 'NO_MATCH', 'UNAVAILABLE'].includes(
      String(latest.outcome),
    ) &&
    (latest.outcome !== 'RESOLVED' ||
      options.some(
        (option) =>
          option.id === latest.resolvedChoiceOptionId &&
          option.key === latest.resolvedChoiceKeySnapshot,
      ))
  )
    resolution = {
      id: String(latest.id),
      status: latest.status as ChoiceResolution['status'],
      outcome: latest.outcome as ChoiceResolution['outcome'],
      optionId:
        latest.outcome === 'RESOLVED' ? String(latest.resolvedChoiceOptionId) : null,
      optionKey:
        latest.outcome === 'RESOLVED' ? String(latest.resolvedChoiceKeySnapshot) : null,
      rationale: typeof latest.rationale === 'string' ? latest.rationale : null,
      publishedAt: iso(latest.publishedAt),
      ...(translations(latest.i18n, ['rationale'])
        ? { i18n: translations(latest.i18n, ['rationale']) }
        : {}),
      ...(typeof latest.lang === 'string' ? { lang: latest.lang } : {}),
    };
  return {
    versionId: row.id,
    configHash: row.configHash,
    ownerKey: row.ownerKey as string,
    scope: row.scope as 'BOUT' | 'MISSION',
    targetId: row.targetId,
    prompt: typeof row.prompt === 'string' ? row.prompt : null,
    selectionRequired: row.selectionRequired === true,
    resolutionMode: row.resolutionMode === 'MANUAL' ? 'MANUAL' : 'NONE',
    resolutionDeadlineAt: iso(row.resolutionDeadlineAt),
    resolutionCriteria:
      typeof row.resolutionCriteria === 'string' ? row.resolutionCriteria : null,
    options,
    selectedOptionId,
    resolution,
    ...(translations(row.i18n, ['prompt', 'resolutionCriteria'])
      ? { i18n: translations(row.i18n, ['prompt', 'resolutionCriteria']) }
      : {}),
    ...(typeof row.lang === 'string' ? { lang: row.lang } : {}),
    rewardPolicy,
  };
}
