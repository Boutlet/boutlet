import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { MissionIcon } from '~/components/icons';
import { useUiTranslation } from '~/lib/i18n';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import {
  getPostBoutContextPath,
  getPostBoutQuote,
} from '~/lib/posts/post-bout-presentation';

import { PostQuotePreview } from './post-quote-preview';

const missionRowClassName =
  'flex min-h-11 min-w-0 items-center gap-1.5 rounded-md text-xs text-muted-foreground';

export function PostBoutContextSection({
  post,
  filesById,
}: {
  post: SafePost;
  filesById?: HomePostsResources['filesById'];
}) {
  const ui = useUiTranslation();
  const context = post.boutContext;
  if (!context) return null;
  const quote = getPostBoutQuote(post, filesById);
  const mission = context.role === 'SIGNAL' ? context.mission : null;
  if (!quote && !mission) return null;
  const missionContent = mission && (
    <>
      <MissionIcon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="shrink-0">{ui('posts.boutSignalMission')}</span>
      <span aria-hidden="true" className="shrink-0">
        ·
      </span>
      <span className="min-w-0 truncate font-medium text-foreground">
        {mission.title}
      </span>
    </>
  );
  return (
    <section
      data-slot="post-bout-context"
      data-no-post-open
      aria-label={ui('posts.boutContext')}
      className="min-w-0 space-y-2"
    >
      {quote && <PostQuotePreview quote={quote} />}
      {mission &&
        (mission.post ? (
          <Link
            data-slot="post-bout-mission-link"
            data-no-post-open
            to={getPostBoutContextPath(mission.post)}
            title={mission.title}
            className={`${missionRowClassName} outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus`}
          >
            {missionContent}
          </Link>
        ) : (
          <div
            data-slot="post-bout-mission-summary"
            data-no-post-open
            title={mission.title}
            className={missionRowClassName}
          >
            {missionContent}
          </div>
        ))}
    </section>
  );
}
