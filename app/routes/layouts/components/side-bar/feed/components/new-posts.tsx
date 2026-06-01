import type { ScrollTarget } from '~/lib/feed-scroll';
import NewPostsButton from '~/routes/layouts/components/feed/new-posts-button';

interface Props {
  count: number;
  scrollRef: React.RefObject<HTMLDivElement>;
  onAfterScrollToTop?: () => void;
}

export default function NewPosts({
  count,
  scrollRef: _scrollRef,
  onAfterScrollToTop,
}: Props) {
  const scrollTargets: ScrollTarget[] = ['scrollRef'];

  return (
    <div className="pointer-events-none absolute top-15 left-1/2 z-20 h-0 -translate-x-1/2 transform">
      <NewPostsButton
        count={count}
        scrollTargets={scrollTargets}
        onAfterScrollToTop={onAfterScrollToTop}
      />
    </div>
  );
}
