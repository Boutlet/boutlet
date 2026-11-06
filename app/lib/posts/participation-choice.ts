import type {
  ChoiceContext,
  ChoiceDraftContext,
} from '~/common/choices/participation-choice';
import {
  parseChoiceRewardPolicy,
  validateChoiceRewardPolicyForOptions,
} from '~/common/choices/participation-choice';

const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const id = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(value);
const text = (value: unknown, limit: number): value is string | null =>
  value === null || (typeof value === 'string' && value.length <= limit);

/** Validate the public contract before restoring a draft or drawing controls. */
export function isChoiceContext(value: unknown): value is ChoiceContext {
  if (
    !object(value) ||
    !id(value.versionId) ||
    typeof value.configHash !== 'string' ||
    !/^[a-f0-9]{64}$/i.test(value.configHash) ||
    !['BOUT', 'MISSION'].includes(String(value.scope)) ||
    !id(value.targetId) ||
    value.ownerKey !== `${value.scope}:${value.targetId}` ||
    !text(value.prompt, 50_000) ||
    typeof value.selectionRequired !== 'boolean' ||
    !['NONE', 'MANUAL'].includes(String(value.resolutionMode)) ||
    !text(value.resolutionCriteria, 50_000) ||
    !(
      value.resolutionDeadlineAt === null ||
      (typeof value.resolutionDeadlineAt === 'string' &&
        Number.isFinite(Date.parse(value.resolutionDeadlineAt)))
    ) ||
    !Array.isArray(value.options) ||
    value.options.length < 2 ||
    value.options.length > 5
  )
    return false;
  const ids = new Set<string>(),
    keys = new Set<string>();
  for (const option of value.options) {
    if (
      !object(option) ||
      !id(option.id) ||
      ids.has(option.id) ||
      typeof option.key !== 'string' ||
      !option.key ||
      option.key.length > 80 ||
      keys.has(option.key) ||
      typeof option.label !== 'string' ||
      !option.label.trim() ||
      option.label.length > 160 ||
      !text(option.description, 50_000) ||
      !Number.isSafeInteger(option.displayOrder)
    )
      return false;
    ids.add(option.id);
    keys.add(option.key);
  }
  if (!(value.selectedOptionId === null || ids.has(value.selectedOptionId as string)))
    return false;
  if (value.resolution !== null) {
    const result = value.resolution;
    if (
      !object(result) ||
      !id(result.id) ||
      !['PROVISIONAL', 'FINAL'].includes(String(result.status)) ||
      !['RESOLVED', 'NO_CONCLUSION', 'NO_MATCH', 'UNAVAILABLE'].includes(
        String(result.outcome),
      ) ||
      !text(result.rationale, 50_000) ||
      !(
        result.publishedAt === null ||
        (typeof result.publishedAt === 'string' &&
          Number.isFinite(Date.parse(result.publishedAt)))
      )
    )
      return false;
    if (result.outcome === 'RESOLVED') {
      const selected = value.options.find(
        (option) => object(option) && option.id === result.optionId,
      );
      if (!selected || (selected as Record<string, unknown>).key !== result.optionKey)
        return false;
    } else if (result.optionId !== null || result.optionKey !== null) return false;
  }
  try {
    const policy = parseChoiceRewardPolicy(value.rewardPolicy);
    validateChoiceRewardPolicyForOptions(
      policy,
      value.options as ChoiceContext['options'],
      value.resolutionMode as ChoiceContext['resolutionMode'],
    );
  } catch {
    return false;
  }
  return true;
}

export function choiceDraft(
  context: ChoiceContext,
  selectedOptionId: string | null,
): ChoiceDraftContext {
  return {
    versionId: context.versionId,
    configHash: context.configHash,
    ownerKey: context.ownerKey,
    selectedOptionId,
  };
}

/** Labels are display-only; never derive the selected key or reward rules from them. */
export function localizedChoiceText(
  source: { i18n?: unknown },
  field: string,
  fallback: string | null,
  language: string,
): string | null {
  const locale = language.toLowerCase().split('-')[0];
  const i18n = object(source.i18n) ? source.i18n : null;
  const fields = i18n && object(i18n[field]) ? i18n[field] : null;
  const translated = fields?.[locale];
  return typeof translated === 'string' && translated.trim()
    ? translated.trim()
    : fallback;
}

/** A saved selection wins; a valid link can fill an existing draft that has no selection. */
export function initialChoiceSelection(
  context: ChoiceContext | null | undefined,
  _draftExists: boolean,
  search: string,
  locationState?: unknown,
): string | null {
  if (!context) return null;
  if (context.options.some((option) => option.id === context.selectedOptionId))
    return context.selectedOptionId;
  const hint = choicePreferenceKey(context, search);
  if (
    !hint ||
    (object(locationState) && locationState[choicePreferenceStateKey] === hint)
  )
    return null;
  const query = new URLSearchParams(search);
  const optionId = query.get('choiceOptionId');
  return optionId;
}

/** Loader objects are recreated on navigation; only immutable choice identity resets selection. */
export function choiceContextIdentity(context: ChoiceContext | null | undefined): string {
  return context ? `${context.ownerKey}:${context.versionId}:${context.configHash}` : '';
}

const choicePreferenceStateKey = 'signalChoicePreferenceConsumed';
const choicePreferenceKey = (
  context: ChoiceContext | null | undefined,
  search: string,
) => {
  if (!context) return null;
  const query = new URLSearchParams(search);
  const optionId = query.get('choiceOptionId');
  return query.get('choiceVersionId') === context.versionId &&
    context.options.some((option) => option.id === optionId)
    ? `${choiceContextIdentity(context)}:${optionId}`
    : null;
};

/** An explicit override/clear/discard consumes the old hint without changing the editor URL. */
export function consumeChoicePreference(
  context: ChoiceContext | null | undefined,
  search: string,
  locationState: unknown,
): unknown {
  const hint = choicePreferenceKey(context, search);
  if (
    !hint ||
    (object(locationState) && locationState[choicePreferenceStateKey] === hint)
  )
    return locationState;
  return {
    ...(object(locationState) ? locationState : {}),
    [choicePreferenceStateKey]: hint,
  };
}
