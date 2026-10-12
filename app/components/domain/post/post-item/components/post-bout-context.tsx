import {
  ArrowRight,
  ChevronDown,
  ClipboardList,
  CornerUpLeft,
  Orbit,
  Paperclip,
} from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

import { getPostTextLanguage } from '~/components/domain/post/renderer/components/post-content-language-context';
import { Button } from '~/components/ui/primitives/button';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import {
  formatPostBoutDeadline,
  formatPostBoutUnits,
  getPostBoutContextPath,
  getPostBoutReferences,
  getPostBoutRoundState,
  type PostBoutContext,
} from '~/lib/posts/post-bout-presentation';

const contextLinkClassName =
  'flex min-h-11 min-w-0 items-start gap-2.5 rounded-lg p-2.5 outline-none hover:bg-neutral-soft focus-visible:ring-2 focus-visible:ring-focus';

export function PostBoutContextSection({
  context,
  postId,
  postPath,
  snapshotAt,
}: {
  context: PostBoutContext | null | undefined;
  postId: string;
  postPath?: string;
  snapshotAt: number;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  if (!context) return null;
  const { role, topic, mission, round } = context;
  const references = getPostBoutReferences(context, postId);
  const roundState = getPostBoutRoundState(round, snapshotAt);
  const budget =
    round &&
    formatPostBoutUnits(
      round.budgetUnits,
      round.unitDecimals,
      round.unitSymbol,
      language,
    );
  const maxAward =
    round &&
    formatPostBoutUnits(
      round.maxAwardUnits,
      round.unitDecimals,
      round.unitSymbol,
      language,
    );
  const deadline = round && formatPostBoutDeadline(round.submissionsCloseAt, language);
  const topicLabel = ui(
    role === 'SIGNAL' ? 'posts.boutParticipatingInTopic' : 'posts.boutConnectedTopic',
  );
  const topicContent = (
    <>
      <Orbit aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-text" />
      <span className="min-w-0 flex-1">
        <span className="mb-0.5 block text-xs text-muted-foreground">{topicLabel}</span>
        <span className="line-clamp-2 block text-sm leading-relaxed font-medium wrap-anywhere">
          {topic.title}
        </span>
      </span>
    </>
  );
  return (
    <section
      data-slot="post-bout-context"
      data-no-post-open
      aria-label={ui('posts.boutContext')}
      className="space-y-3"
    >
      {role === 'BOUT' && topic.summary?.trim() && (
        <p className="rounded-lg bg-neutral-soft p-3 text-sm leading-relaxed wrap-anywhere">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">
            {ui('posts.boutTopicSummary')}
          </span>
          <span className="line-clamp-3">{topic.summary}</span>
        </p>
      )}
      {(role !== 'BOUT' || references.length > 0) && (
        <div className="space-y-1 rounded-xl border border-border-subtle p-1">
          {role !== 'BOUT' &&
            (topic.post ? (
              <Link
                data-slot="post-bout-topic-link"
                to={getPostBoutContextPath(topic.post)}
                className={contextLinkClassName}
              >
                {topicContent}
              </Link>
            ) : (
              <div className={contextLinkClassName}>{topicContent}</div>
            ))}
          {role === 'SIGNAL' &&
            mission &&
            (mission.post ? (
              <Link
                data-slot="post-bout-mission-link"
                to={getPostBoutContextPath(mission.post)}
                className={contextLinkClassName}
              >
                <ClipboardList
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                />
                <span className="min-w-0 flex-1">
                  <span className="mb-0.5 block text-xs text-muted-foreground">
                    {ui('posts.boutConnectedMission')}
                  </span>
                  <span className="line-clamp-2 block text-sm leading-relaxed wrap-anywhere">
                    {mission.title}
                  </span>
                </span>
              </Link>
            ) : (
              <p className="px-2.5 py-2 text-xs leading-relaxed wrap-anywhere text-muted-foreground">
                {ui('posts.boutConnectedMission')}: {mission.title}
              </p>
            ))}
          {references.map((reference) => (
            <PostBoutReference key={reference.id} reference={reference} />
          ))}
        </div>
      )}
      {role === 'SIGNAL' && context.contributionDelta?.trim() && (
        <p className="text-sm leading-relaxed wrap-anywhere">
          <span className="mr-2 font-medium text-brand-text">
            {ui('posts.boutContributionDelta')}
          </span>
          <span className="line-clamp-3">{context.contributionDelta}</span>
        </p>
      )}
      {role === 'SIGNAL' &&
        context.evidenceCount != null &&
        context.evidenceCount > 0 && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Paperclip aria-hidden="true" className="size-3.5 shrink-0" />
            {ui('posts.boutEvidenceCount', {
              count: new Intl.NumberFormat(language).format(context.evidenceCount),
            })}
          </p>
        )}
      {(role === 'BOUT' || role === 'MISSION') && (
        <>
          {(budget || (role === 'BOUT' && context.signalCount != null)) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-relaxed">
              {role === 'BOUT' && context.signalCount != null && (
                <span className="text-muted-foreground">
                  {ui('posts.boutSignalCount', {
                    count: new Intl.NumberFormat(language).format(context.signalCount),
                  })}
                </span>
              )}
              {budget && (
                <span className="max-w-full min-w-0 font-medium wrap-anywhere text-brand-text">
                  {ui('posts.boutRoundBudget', { amount: budget })}
                </span>
              )}
              {role === 'MISSION' && maxAward && (
                <span className="max-w-full min-w-0 wrap-anywhere text-muted-foreground">
                  {ui('posts.boutMaxAward', { amount: maxAward })}
                </span>
              )}
            </div>
          )}
          {role === 'MISSION' && deadline && round && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              <time dateTime={round.submissionsCloseAt}>
                {ui('posts.boutDeadline', { date: deadline })}
              </time>
            </p>
          )}
          {role === 'MISSION' && (
            <Button
              appearance="soft"
              tone="brand"
              size="lg"
              nativeButton={false}
              render={
                <Link
                  data-slot="post-bout-mission-cta"
                  to={
                    mission?.post
                      ? getPostBoutContextPath(mission.post)
                      : (postPath ?? getPostBoutContextPath({ id: postId }))
                  }
                />
              }
              className="max-w-full"
            >
              {ui(
                roundState === 'open'
                  ? 'posts.boutViewConditions'
                  : 'posts.boutViewMission',
              )}
              <ArrowRight aria-hidden="true" />
            </Button>
          )}
        </>
      )}
    </section>
  );
}

function PostBoutReference({
  reference,
}: {
  reference: PostBoutContext['references'][number];
}) {
  const ui = useUiTranslation();
  const [expanded, setExpanded] = useState(false);
  const instanceId = useId();
  const title = reference.title?.trim() || ui('posts.viewPost_40a36');
  const preview = reference.previewText?.trim();
  const previewId = `bout-reference-${reference.id}-${instanceId}`;
  return (
    <div data-slot="post-bout-reference" className="rounded-lg bg-neutral-soft">
      <div className="flex min-w-0 items-start gap-1 p-2.5">
        <Link
          to={getPostBoutContextPath(reference)}
          className="flex min-h-11 min-w-0 flex-1 items-start gap-2.5 rounded-sm outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-focus"
        >
          <CornerUpLeft
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          />
          <span className="min-w-0 flex-1">
            <span className="mb-0.5 block text-xs text-muted-foreground">
              {ui('posts.boutReferencePost')}
            </span>
            <span
              lang={getPostTextLanguage(reference.lang)}
              className="line-clamp-2 block text-sm leading-relaxed font-medium wrap-anywhere"
            >
              {title}
            </span>
            {reference.author && (
              <span className="mt-1 block truncate text-xs text-muted-foreground">
                {reference.author.displayName ||
                  (reference.author.handle
                    ? `@${reference.author.handle}`
                    : ui('posts.user_5c50d'))}
              </span>
            )}
          </span>
        </Link>
        {preview && (
          <Button
            appearance="ghost"
            tone="neutral"
            size="lg"
            iconOnly
            aria-expanded={expanded}
            aria-controls={previewId}
            aria-label={ui('posts.boutToggleReferencePreview', { title })}
            onClick={() => setExpanded(!expanded)}
          >
            <ChevronDown
              aria-hidden="true"
              className={cn('transition-transform', expanded && 'rotate-180')}
            />
          </Button>
        )}
      </div>
      {preview && (
        <p
          id={previewId}
          lang={getPostTextLanguage(reference.lang)}
          hidden={!expanded}
          className="px-3 pb-3 text-sm leading-relaxed wrap-anywhere text-muted-foreground"
        >
          <span className="line-clamp-5">{preview}</span>
        </p>
      )}
    </div>
  );
}
