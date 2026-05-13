import { FaArrowUp } from 'react-icons/fa6';

import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { interpolate, toComma } from '~/lib/utils';

interface Props {
  count: number;
  scrollRef: React.RefObject<HTMLDivElement>;
  onAfterScrollToTop?: () => void;
}

export default function NewPosts({ count, scrollRef, onAfterScrollToTop }: Props) {
  const { t } = useRootLoaderData();

  const handleClick = () => {
    const el = scrollRef.current;
    if (!el) return;

    if (!onAfterScrollToTop) {
      el.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    let cleared = false;
    const clearOnce = () => {
      if (cleared) return;
      cleared = true;
      onAfterScrollToTop();
    };

    const finishIfAtTop = () => {
      if (el.scrollTop <= 2) clearOnce();
    };

    el.addEventListener('scrollend', finishIfAtTop, { once: true });
    el.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => {
      el.removeEventListener('scrollend', finishIfAtTop);
      finishIfAtTop();
    }, 600);
  };

  return (
    <div className="pointer-events-none absolute top-15 left-1/2 z-20 h-0 -translate-x-1/2 transform">
      <Button
        variant="primary"
        className="pointer-events-auto h-auto rounded-full px-4 py-2 text-base font-medium shadow"
        onClick={handleClick}
      >
        {count > 1
          ? interpolate(t.sideBar.feed.newPostsWithCount, { count: toComma(count) })
          : t.sideBar.feed.newPosts}
        <FaArrowUp className="size-3.5" />
      </Button>
    </div>
  );
}
