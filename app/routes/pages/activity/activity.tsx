import { ActivityIcon } from '~/components/icons';
import { PageSeo } from '~/components/page-seo';
import useRootLoaderData from '~/hooks/use-root-loader-data';

export default function ActivityPage() {
  const root = useRootLoaderData();
  return (
    <section aria-label="내 활동">
      <PageSeo
        title="내 활동"
        description="활동 내역을 준비하고 있어요."
        locale={root?.lang ?? 'ko'}
        robots="noindex,nofollow"
      />
      <div className="flex flex-col items-center gap-5 py-24 text-center">
        <ActivityIcon className="size-10 text-muted-foreground" />
        <h1 className="text-xl font-semibold">내 활동 준비 중</h1>
        <p className="text-sm text-muted-foreground">
          Season 0가 시작되면 내 활동을 확인할 수 있습니다.
        </p>
      </div>
    </section>
  );
}
