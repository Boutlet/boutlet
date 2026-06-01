import { FaArrowUp } from 'react-icons/fa6';

import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { scrollFeedTargetsToTop, type ScrollTarget } from '~/lib/feed-scroll';
import { cn, interpolate, toComma } from '~/lib/utils';

interface Props {
  count: number;
  scrollTargets?: ScrollTarget[];
  onAfterScrollToTop?: () => void;
  className?: string;
}

export default function NewPostsButton({
  count,
  scrollTargets = ['root'],
  onAfterScrollToTop,
  className,
}: Props) {
  const { t } = useRootLoaderData();

  const handleClick = () => {
    scrollFeedTargetsToTop(scrollTargets, onAfterScrollToTop);
  };

  return (
    <Button
      variant="primary"
      className={cn(
        'pointer-events-auto h-auto rounded-full px-4 py-2 text-base font-medium shadow',
        className,
      )}
      onClick={handleClick}
    >
      {count > 1
        ? interpolate(t.sideBar.feed.newPostsWithCount, { count: toComma(count) })
        : t.sideBar.feed.newPosts}
      <FaArrowUp className="size-3.5" />
    </Button>
  );
}
