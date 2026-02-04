import { FaArrowUp } from 'react-icons/fa6';

import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { interpolate, toComma } from '~/lib/utils';

interface Props {
  count: number;
  scrollRef: React.RefObject<HTMLDivElement>;
}

export default function NewInsights({ count, scrollRef }: Props) {
  const { t } = useRootLoaderData();

  return (
    <div className="pointer-events-none absolute top-15 left-1/2 z-20 h-0 -translate-x-1/2 transform">
      <Button
        variant="primary"
        className="pointer-events-auto h-auto rounded-full px-4 py-2 text-base font-medium shadow"
        onClick={() => {
          if (scrollRef.current) {
            scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
      >
        {count > 1
          ? interpolate(t.sideBar.feed.newInsightsWithCount, { count: toComma(count) })
          : t.sideBar.feed.newInsights}
        <FaArrowUp className="size-3.5" />
      </Button>
    </div>
  );
}
