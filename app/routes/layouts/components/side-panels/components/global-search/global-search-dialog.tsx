import { Search, XIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { ChannelData, SafePost, UserPreview } from '~/common/types/data.types';
import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import { Skeleton } from '~/components/ui/skeleton';
import { useDebounce } from '~/hooks/use-debounce';
import { useRecentSearches } from '~/hooks/use-recent-search';
import useRootLoaderData, { useRootInitDataStore } from '~/hooks/use-root-loader-data';
import { channelsList } from '~/lib/api/channels/channels-list.api';
import { postsList } from '~/lib/api/posts/posts-list.api';
import { usersList } from '~/lib/api/users/users-list.api';

import ChannelsResult from './components/channels-result';
import PostsResult from './components/posts-result';
import RecentSearches from './components/recent-searches';
import TrendingChannels from './components/trending-channels';
import UsersResult from './components/users-result';

const CHANNELS_USERS_LIMIT = 10;
const POSTS_LIMIT = 20;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function GlobalSearchDialog({ open, onOpenChange }: Props) {
  const { t, user } = useRootLoaderData();
  const { trendingChannels } = useRootInitDataStore();
  const [text, setText] = useState('');
  const keyword = useDebounce(text, 1_000);
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setText(e.target.value);
  const handleClear = () => setText('');

  const searches = useRecentSearches({
    scope: user ? `global-social-search:${user.handle}` : 'global-social-search',
    maxItems: 10,
    normalizer: (s) => s.trim(),
  });

  const [isSearching, setIsSearching] = useState(false);
  const [channels, setChannels] = useState<ChannelData[] | null>(null);
  const [channelsCursor, setChannelsCursor] = useState<string | null>(null);
  const [users, setUsers] = useState<UserPreview[] | null>(null);
  const [usersCursor, setUsersCursor] = useState<string | null>(null);
  const [posts, setPosts] = useState<SafePost[] | null>(null);
  const [postsCursor, setPostsCursor] = useState<string | null>(null);
  const search = async (keyword: string) => {
    if (!keyword || keyword.trim().length === 0 || isSearching) {
      return;
    }
    setIsSearching(true);
    try {
      const [channelsResult, usersResult, postsResult] = await Promise.all([
        channelsList({ keyword, limit: CHANNELS_USERS_LIMIT, orderBy: 'latest-post' }),
        usersList({ keyword, limit: CHANNELS_USERS_LIMIT, orderBy: 'desc' }),
        postsList({ keyword, limit: POSTS_LIMIT, orderBy: 'desc' }),
      ]);
      let saveKeyword = false;
      if (channelsResult.ok !== false) {
        setChannels(channelsResult.data.items);
        setChannelsCursor(channelsResult.data.cursor || null);
        if (channelsResult.data.items.length > 0) {
          saveKeyword = true;
        }
      }
      if (usersResult.ok !== false) {
        setUsers(usersResult.data.items);
        setUsersCursor(usersResult.data.cursor || null);
        if (usersResult.data.items.length > 0) {
          saveKeyword = true;
        }
      }
      if (postsResult.ok !== false) {
        setPosts(postsResult.data.items);
        setPostsCursor(postsResult.data.cursor || null);
        if (postsResult.data.items.length > 0) {
          saveKeyword = true;
        }
      }
      if (saveKeyword) {
        searches.add(keyword);
      }
    } catch (error) {
      console.error('Error searching:', error);
    } finally {
      setIsSearching(false);
    }
  };
  const isDirectedSearch = useRef(false);
  const directedSearch = (keyword: string) => {
    isDirectedSearch.current = true;
    search(keyword);
    setText(keyword);
  };
  useEffect(() => {
    if (isDirectedSearch.current) {
      isDirectedSearch.current = false;
      return;
    }
    if (keyword.trim().length === 0) {
      setChannels(null);
      setChannelsCursor(null);
      setUsers(null);
      setUsersCursor(null);
      setPosts(null);
      setPostsCursor(null);
    }
    search(keyword);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyword]);

  const isSearched = channels !== null || users !== null || posts !== null;
  const isEmptySearched =
    channels?.length === 0 && users?.length === 0 && posts?.length === 0;

  // 오픈시 초기화
  useEffect(() => {
    if (open) {
      setText('');
      setChannels(null);
      setChannelsCursor(null);
      setUsers(null);
      setUsersCursor(null);
      setPosts(null);
      setPostsCursor(null);
    }
  }, [open]);

  const handleClose = () => {
    onOpenChange(false);
  };

  // ? Debug
  useEffect(() => {
    // console.log('trendingChannels', trendingChannels);
  }, [trendingChannels]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-4rem)] w-full max-w-full min-w-0 overflow-x-hidden p-0 t:max-h-[calc(100vh-4rem)]! t:max-w-xl!"
      >
        <div className="flex h-full min-w-0 flex-col overflow-hidden">
          {/* 상단 - 검색 */}
          <div className="sticky top-0 z-10 flex h-16 w-full shrink-0 items-center justify-between border-b bg-background px-4">
            <Search className="mr-4 size-5 text-muted-foreground/80" />
            <input
              className="h-full w-full text-lg text-foreground outline-none selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground/80"
              placeholder={t.header.globalSearch.placeholder}
              value={text}
              onChange={handleChange}
            />
            {text ? (
              <Button variant="ghost" size="icon" onClick={handleClear}>
                <XIcon className="size-4" />
              </Button>
            ) : (
              <div className="w-9" />
            )}
          </div>

          <SmoothFadeIn
            offsetX={0}
            replayKey={isSearching ? 'searching' : 'searched'}
            className="min-h-100 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-2 py-4"
          >
            {isSearching && (
              <div className="my-2 flex flex-col gap-3">
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="h-5 w-2/3" />
              </div>
            )}
            {!isSearching && isSearched && isEmptySearched && (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {t.header.globalSearch.noResults}
              </p>
            )}

            <div className="min-w-0 space-y-5.5">
              {/* 최근 검색 */}
              {!isSearching && !isSearched && searches.items.length > 0 && (
                <RecentSearches searches={searches} directedSearch={directedSearch} />
              )}

              {/* 인기 채널 */}
              {!isSearching &&
                !isSearched &&
                trendingChannels &&
                trendingChannels.length > 0 && (
                  <TrendingChannels channels={trendingChannels} onClose={handleClose} />
                )}

              {/* 채널 검색 결과 */}
              {!isSearching && isSearched && channels?.length > 0 && (
                <ChannelsResult
                  channels={channels}
                  isMore={channelsCursor !== null}
                  onClose={handleClose}
                />
              )}

              {/* 유저 검색 결과 */}
              {!isSearching && isSearched && users?.length > 0 && (
                <UsersResult
                  users={users}
                  isMore={usersCursor !== null}
                  onClose={handleClose}
                />
              )}

              {/* 포스트 검색 결과 */}
              {!isSearching && isSearched && posts?.length > 0 && (
                <PostsResult
                  posts={posts}
                  isMore={postsCursor !== null}
                  onClose={handleClose}
                />
              )}
            </div>
          </SmoothFadeIn>
        </div>
      </DialogContent>
    </Dialog>
  );
}
