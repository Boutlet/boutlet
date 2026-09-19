import { LeaderboardIcon } from '~/components/icons';
import { PageSeo } from '~/components/page-seo';
import useRootLoaderData from '~/hooks/use-root-loader-data';

export default function LeaderboardPage() {
  const root = useRootLoaderData();
  return (
    <section aria-label="리더보드">
      <PageSeo
        title="리더보드"
        description="리더보드를 준비하고 있어요."
        locale={root?.lang ?? 'ko'}
        robots="noindex,nofollow"
      />
      <div className="flex flex-col items-center gap-5 py-24 text-center">
        <LeaderboardIcon className="size-10 text-muted-foreground" />
        <h1 className="text-xl font-semibold">리더보드 준비 중</h1>
        <p className="text-sm text-muted-foreground">
          Season 0가 시작되면 리더보드를 확인할 수 있습니다.
        </p>
      </div>
    </section>
  );
}
