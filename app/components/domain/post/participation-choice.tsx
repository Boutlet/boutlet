import { useId } from 'react';

import type { ChoiceContext } from '~/common/choices/participation-choice';
import { Button } from '~/components/ui/primitives/button';
import { Radio, RadioGroup } from '~/components/ui/primitives/radio';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { localizedChoiceText } from '~/lib/posts/participation-choice';

/** Inline single-selection rows work equally in a narrow feed and a mobile editor. */
export function ParticipationChoiceSelector({
  choice,
  value,
  onChange,
  disabled = false,
  composing = false,
}: {
  choice: ChoiceContext;
  value: string | null;
  onChange: (optionId: string | null) => void;
  disabled?: boolean;
  composing?: boolean;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const labelId = useId();
  return (
    <div className="space-y-3" data-slot="participation-choice" data-no-post-open>
      <div className="space-y-1">
        <p id={labelId} className="text-sm font-medium">
          {composing
            ? ui('posts.choiceTitle')
            : localizedChoiceText(choice, 'prompt', choice.prompt, language) ||
              ui('posts.choiceQuestion')}
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {ui(
              choice.selectionRequired ? 'posts.choiceChooseOne' : 'posts.choiceOptional',
            )}
          </span>
        </p>
        {composing && choice.prompt && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            {localizedChoiceText(choice, 'prompt', choice.prompt, language)}
          </p>
        )}
      </div>
      <RadioGroup
        value={value ?? ''}
        onValueChange={(next) => onChange(typeof next === 'string' && next ? next : null)}
        disabled={disabled}
        aria-labelledby={labelId}
        className="grid gap-2"
      >
        {choice.options.map((option, index) => (
          <label
            key={option.id}
            className={`flex min-h-12 min-w-0 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${value === option.id ? 'border-brand-border bg-brand-soft/40' : 'border-border-subtle bg-surface hover:bg-neutral-soft/40'} ${disabled ? 'cursor-default opacity-60' : ''}`}
          >
            <Radio value={option.id} className="mt-0.5 shrink-0" />
            <span className="min-w-0 space-y-1">
              <span className="block text-sm leading-5 font-medium wrap-anywhere">
                <span className="mr-1.5 text-muted-foreground">
                  {String.fromCharCode(65 + index)}.
                </span>
                {localizedChoiceText(option, 'label', option.label, language)}
              </span>
              {!composing && option.description && (
                <span className="block text-xs leading-5 wrap-anywhere text-muted-foreground">
                  {localizedChoiceText(
                    option,
                    'description',
                    option.description,
                    language,
                  )}
                </span>
              )}
            </span>
          </label>
        ))}
      </RadioGroup>
      {!choice.selectionRequired && value && (
        <Button
          appearance="ghost"
          size="xs"
          disabled={disabled}
          onClick={() => onChange(null)}
        >
          {ui('posts.choiceClear')}
        </Button>
      )}
    </div>
  );
}

export function ParticipationChoiceBadge({
  choice,
  language,
}: {
  choice?: ChoiceContext | null;
  language: string;
}) {
  const ui = useUiTranslation();
  const option = choice?.options.find((option) => option.id === choice.selectedOptionId);
  if (!choice || !option) return null;
  return (
    <span
      data-slot="participation-choice-badge"
      className="inline-flex max-w-full items-center rounded-md bg-neutral-soft px-2 py-1 text-xs font-medium wrap-anywhere text-muted-foreground"
    >
      {ui('posts.choiceSelected', {
        option: localizedChoiceText(option, 'label', option.label, language),
      })}
    </span>
  );
}

export function ParticipationChoiceResult({
  choice,
  language,
}: {
  choice?: ChoiceContext | null;
  language: string;
}) {
  const ui = useUiTranslation();
  if (!choice) return null;
  const result = choice.resolution;
  const option =
    result?.outcome === 'RESOLVED'
      ? choice.options.find((option) => option.id === result.optionId)
      : null;
  return (
    <div data-slot="participation-choice-result" className="space-y-2 text-xs leading-5">
      <ParticipationChoiceBadge choice={choice} language={language} />
      <p>
        <span className="mr-2 text-muted-foreground">{ui('posts.choiceResult')}</span>
        <span className="font-medium">
          {option
            ? localizedChoiceText(option, 'label', option.label, language)
            : ui(
                choice.resolutionMode === 'NONE'
                  ? 'posts.choiceOpinionMode'
                  : result
                    ? 'posts.choiceNoConclusion'
                    : 'posts.choicePending',
              )}
        </span>
        {result && (
          <span className="ml-2 text-muted-foreground">
            {ui(
              result.status === 'FINAL' ? 'posts.choiceFinal' : 'posts.choiceProvisional',
            )}
          </span>
        )}
      </p>
      {choice.rewardPolicy && (
        <p className="text-muted-foreground">
          {ui(
            {
              NEUTRAL: 'posts.choiceNeutralReward',
              WINNER_ONLY: 'posts.choiceWinnerReward',
              WEIGHTED: 'posts.choiceWeightedReward',
              EQUAL: 'posts.choiceEqualReward',
            }[choice.rewardPolicy.mode],
          )}
        </p>
      )}
    </div>
  );
}
