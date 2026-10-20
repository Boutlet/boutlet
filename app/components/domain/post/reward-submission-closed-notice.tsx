import { cn } from 'tailwind-variants';

import { RewardGuideIcon } from '~/components/icons';
import { useUiTranslation } from '~/lib/i18n';

/** Informational, not an error or a publishing restriction. Applies only to this round. */
export function RewardSubmissionClosedNotice({
  compact = false,
  showExistingSubmissions = false,
  className,
}: {
  compact?: boolean;
  showExistingSubmissions?: boolean;
  className?: string;
}) {
  const ui = useUiTranslation();
  return (
    <div
      data-slot="reward-submission-closed-notice"
      role="status"
      className={cn(
        compact
          ? 'space-y-2 text-xs'
          : 'space-y-2 rounded-xl bg-neutral-soft/40 p-4 text-sm dark:bg-neutral-soft',
        className,
      )}
    >
      {!compact && (
        <p className="flex items-start gap-2 font-medium">
          <RewardGuideIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {ui('editor.rewardSubmissionsClosedTitle')}
        </p>
      )}
      <p className="leading-relaxed text-muted-foreground">
        {ui('editor.rewardParticipationStillOpen')}
        <br />
        {ui('editor.rewardNewParticipationExcluded')}
      </p>
      {showExistingSubmissions && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {ui('editor.rewardExistingSubmissionsUnaffected')}
        </p>
      )}
    </div>
  );
}
