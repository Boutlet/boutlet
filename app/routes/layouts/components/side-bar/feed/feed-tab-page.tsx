import PenPost from '~/components/svg/pen-post.svg?react';
import { Button } from '~/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { FEED, useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import FeedHeader from './components/feed-header';
import FeedPosts from './components/feed-posts/feed-posts';

interface Props {
  scrollRef: React.RefObject<HTMLDivElement>;
  scrolled: boolean;
}

export default function FeedTabPage({ scrollRef, scrolled }: Props) {
  const { t, user } = useRootLoaderData();
  const { feedTab, setFeedTab } = useFeedStore();
  const { setLoginOpen, setWritePostOpen } = useSideBarStore();

  // * 피드 작성 다이얼로그
  const handleNoteDialogOpen = () => {
    if (!user) return setLoginOpen(true);
    setWritePostOpen(true);
  };

  return (
    <Tabs value={feedTab} onValueChange={setFeedTab} variant="underline">
      <FeedHeader scrolled={scrolled} className="bg-input">
        {/* 탭 리스트 */}
        <TabsList
          className="relative top-1.5"
          indicatorClassName="h-[2px] rounded-[1px] bg-primary dark:bg-primary/80"
        >
          {/* 기본 피드 탭 */}
          <TabsTrigger value="feed" className="mb-2 px-4">
            {t.sideBar.feed.tabs.feed}
          </TabsTrigger>
        </TabsList>

        {/* 우측 기능 버튼 */}
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="ghost"
            onClick={handleNoteDialogOpen}
            className="gap-1.75 px-3 text-sm tracking-tight text-foreground/90 hover:bg-primary/5 hover:text-primary"
          >
            <PenPost />
            {t.sideBar.feed.post.postButton}
          </Button>
        </div>
        {/* {feedTab === FeedTab.POSTS && newPostsCount && (
          <NewPosts count={newPostsCount} scrollRef={scrollRef} />
        )} */}
      </FeedHeader>

      {/* 탭 내용 */}
      <TabsContent value={FEED}>
        <FeedPosts scrollRef={scrollRef} />
      </TabsContent>
    </Tabs>
  );
}
