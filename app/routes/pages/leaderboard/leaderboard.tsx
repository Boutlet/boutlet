import { LeaderboardIcon } from '~/components/icons';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';

import type { Route } from './+types/leaderboard';

export const meta: Route.MetaFunction = () => [];

export const handle = pageSeoRouteHandle;

export default function LeaderboardPage() {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  return (
    <section aria-label={ui('shared.leaderboard_0fd6f')}>
      <PageSeo
        title={ui('shared.leaderboardMetaTitle')}
        description={ui('shared.leaderboardMetaDescription')}
        locale={root?.lang ?? 'ko'}
        robots="noindex,nofollow"
      />
      <div className="flex flex-col items-center gap-5 py-24 text-center">
        <LeaderboardIcon className="size-10 text-muted-foreground" />
        <h1 className="text-xl font-semibold">
          {ui('shared.leaderboardComingSoon_a0627')}
        </h1>
        <p className="text-sm text-muted-foreground">
          {ui('shared.checkOutTheLeaderboardWhenSeason0Starts_40b2e')}
        </p>
      </div>
    </section>
  );
}
