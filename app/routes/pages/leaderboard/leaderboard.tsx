import { useEffect } from 'react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  useNavigation,
  useRevalidator,
  useRouteError,
  useSearchParams,
} from 'react-router';

import { leaderboardLoader } from '~/.server/controllers/leaderboard/leaderboard.controller';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';

import type { Route } from './+types/leaderboard';
import { LeaderboardContent, LeaderboardError } from './leaderboard-content';

export const meta: Route.MetaFunction = () => [];
export const handle = pageSeoRouteHandle;
export const loader = leaderboardLoader;
export const headers: HeadersFunction = () => ({
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Accept-Language',
});

export default function LeaderboardPage({ loaderData: data }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const navigation = useNavigation();
  const revalidator = useRevalidator();
  const [params, setParams] = useSearchParams();
  const matches =
    data.scope.viewerId === (root?.user?.id ?? null) &&
    data.scope.language === root?.lang;
  useEffect(() => {
    if (!matches && revalidator.state === 'idle') void revalidator.revalidate();
  }, [matches, revalidator]);
  return (
    <section className="@container mx-auto min-w-0" aria-label={ui('leaderboard.title')}>
      <PageSeo
        title={ui('leaderboard.metaTitle')}
        description={ui('leaderboard.metaDescription')}
        locale={root?.lang ?? 'en'}
        robots="noindex,nofollow"
      />
      {matches ? (
        <LeaderboardContent
          data={data}
          loading={navigation.state !== 'idle' || revalidator.state !== 'idle'}
          onSeasonChange={(season) => {
            const next = new URLSearchParams(navigation.location?.search ?? params);
            next.set('season', season);
            next.delete('page');
            next.delete('view');
            setParams(next, { preventScrollReset: true });
          }}
        />
      ) : (
        <p role="status" className="py-16 text-center text-sm text-muted-foreground">
          {ui('leaderboard.loading')}
        </p>
      )}
    </section>
  );
}

export function ErrorBoundary() {
  const revalidator = useRevalidator();
  const error = useRouteError();
  const unavailable = isRouteErrorResponse(error) && [400, 404].includes(error.status);
  return (
    <LeaderboardError
      unavailable={unavailable}
      retry={() => void revalidator.revalidate()}
      loading={revalidator.state !== 'idle'}
    />
  );
}
