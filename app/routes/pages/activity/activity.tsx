import { ActivityIcon } from '~/components/icons';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';

export const handle = pageSeoRouteHandle;

export default function ActivityPage() {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  return (
    <section aria-label={ui('shared.myActivity_6bc62')}>
      <PageSeo
        title={ui('shared.myActivity_6bc62')}
        description={ui('shared.yourActivityFeedIsOnItsWay_65313')}
        locale={root?.lang ?? 'ko'}
        robots="noindex,nofollow"
      />
      <div className="flex flex-col items-center gap-5 py-24 text-center">
        <ActivityIcon className="size-10 text-muted-foreground" />
        <h1 className="text-xl font-semibold">
          {ui('shared.myActivityIsComingSoon_ba34f')}
        </h1>
        <p className="text-sm text-muted-foreground">
          {ui('shared.youLlBeAbleToSeeYourActivityWhenSeason_36080')}
        </p>
      </div>
    </section>
  );
}
