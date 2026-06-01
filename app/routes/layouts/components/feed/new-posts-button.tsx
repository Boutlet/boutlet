import { FaArrowUp } from 'react-icons/fa6';

import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { scrollToTopInstant } from '~/lib/scroll';
import { interpolate, toComma } from '~/lib/utils';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

interface Props {
  count: number;
  onAfterScrollToTop?: () => void;
}

export default function NewPostsButton({ count, onAfterScrollToTop }: Props) {
  const { t } = useRootLoaderData();

  const handleClick = () => {
    const rootStore = useRootScrollStore.getState();
    const el = rootStore.getRootEl();
    if (!el) return;
    const currentScrollTop = rootStore.getScrollTop();

    if (!onAfterScrollToTop) {
      if (currentScrollTop > 3000) {
        scrollToTopInstant(el);
        return;
      }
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
    if (currentScrollTop > 3000) {
      scrollToTopInstant(el);
    }
    el.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => {
      el.removeEventListener('scrollend', finishIfAtTop);
      finishIfAtTop();
    }, 600);
  };

  return (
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
  );
}
