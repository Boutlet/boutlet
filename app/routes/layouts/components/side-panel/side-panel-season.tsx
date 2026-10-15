import { useId } from 'react';

import { Markdown } from '~/components/ui/patterns/markdown';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/primitives/dialog';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { useUiTranslation } from '~/lib/i18n';
import type { SidePanelSeason as Season } from '~/lib/side-panel/side-panel.types';

export function SidePanelSeason({
  season,
  language,
}: {
  season: Season | null;
  language: string;
}) {
  const ui = useUiTranslation();
  const id = useId();
  const dates = useClientDateTime(language);
  if (!season) return null;
  const labels = {
    ACTIVE: 'editor.rewardSeasonActive',
    REVIEWING: 'editor.rewardSeasonReviewing',
    FINALIZED: 'editor.rewardSeasonFinalized',
    ARCHIVED: 'editor.rewardSeasonArchived',
  } as const;
  const status = ui(labels[season.status]);
  return (
    <section
      aria-labelledby={id}
      className="rounded-xl border border-border-subtle bg-surface-raised p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="text-sm font-semibold wrap-anywhere">
          {season.title}
        </h2>
        <span className="rounded-md bg-neutral-soft px-2 py-1 text-xs text-neutral-text">
          {status}
        </span>
      </div>
      {season.description && (
        <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">
          {season.description}
        </p>
      )}
      <Dialog>
        <DialogTrigger
          appearance="ghost"
          size="sm"
          className="mt-2 -ml-2 text-brand-text"
        >
          {ui('shell.sidebarSeasonGuide')}
        </DialogTrigger>
        <DialogContent size="md" className="max-h-[calc(100dvh-3rem)]">
          <DialogHeader>
            <DialogTitle>{season.title}</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-5 overflow-y-auto">
            {season.description && (
              <p className="text-sm leading-6 whitespace-pre-wrap">
                {season.description}
              </p>
            )}
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-3 text-sm">
              <dt className="text-muted-foreground">{ui('editor.rewardSeasonStatus')}</dt>
              <dd>{status}</dd>
              {(
                [
                  ['editor.rewardSeasonStartsAt', season.startsAt],
                  ['editor.rewardSeasonSubmissionsEnd', season.submissionsEndAt],
                  ['editor.rewardSeasonReviewsEnd', season.reviewsEndAt],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{ui(label)}</dt>
                  <dd>
                    <time dateTime={value}>{dates.format(value)}</time>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-muted-foreground">
              {ui('editor.rewardDatesLocal', { timeZone: dates.timeZone })}
            </p>
            {season.termsText && (
              <section className="border-t border-border-subtle pt-4">
                <h3 className="mb-3 text-sm font-semibold">
                  {ui('editor.rewardTermsTitle')}
                </h3>
                <Markdown className="text-sm" content={season.termsText} />
              </section>
            )}
          </DialogBody>
        </DialogContent>
      </Dialog>
    </section>
  );
}
