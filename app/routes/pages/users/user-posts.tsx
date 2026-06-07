import { useEffect, useMemo, useState } from 'react';
import { Link, type LoaderFunctionArgs, type MetaFunction } from 'react-router';

import { userPostsLoader } from '~/.server/controllers/users/user-posts.controller';
import type { SafePost } from '~/common/types/data.types';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { postsList } from '~/lib/api/posts/posts-list.api';
import { mergeMeta } from '~/lib/meta';
import { cn, getPostPath } from '~/lib/utils';
import PostItem from '~/routes/layouts/components/feed/post-item';
import PostSkeleton from '~/routes/layouts/components/feed/post-skeleton';
import { useRefreshSignedFiles } from '~/routes/layouts/components/post/renderer/hooks/use-refresh-signed-files';
import { useFeedStore } from '~/stores/use-feed-store';
import { useFullscreenStore } from '~/stores/use-fullscreen-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import UserPinnedPosts from './components/user-pinned-posts';
import UserPostsHeader from './components/user-posts-header';
import useUserPostsLoaderData from './hooks/use-user-posts-loader-data';

const STUB_MESSAGES = {
  noPosts: 'No posts yet.',
};

export const loader = async (args: LoaderFunctionArgs) => {
  return userPostsLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  const mergedMeta = mergeMeta({ t: loaderData.t, matches });
  const withoutTitle = mergedMeta.filter((d) => !('title' in d));
  const withoutDescription = withoutTitle.filter(
    (d) => !('name' in d && d.name === 'description'),
  );
  return [
    ...withoutDescription,
    {
      title: loaderData.authorData?.displayName
        ? `${loaderData.authorData.displayName} | ${loaderData.t.meta.title}`
        : loaderData.t.meta.title,
    },
    {
      name: 'description',
      content: loaderData.authorData?.bio || loaderData.t.meta.description,
    },
  ];
};

export default function UserPostsPage() {
  const { user } = useRootLoaderData();
  const { authorData, pinnedPosts, posts: initialPosts } = useUserPostsLoaderData();

  const {
    filesById,
    addFilesById,
    codeHtmlsByPostId,
    addCodeHtmlsByPostId,
    paywallsByPostId,
    addPaywallsByPostId,
    lockedPaywallsByPostId,
    addLockedPaywallsByPostId,
  } = useFeedStore();
  const { refreshFile } = useRefreshSignedFiles();
  const { handleImageClick } = useFullscreenStore();
  const { handleCommentOpen } = useSideMenuStore();

  const [posts, setPosts] = useState<SafePost[] | null>(null);
  const [postsCursor, setPostsCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const canPin = user?.id === authorData.id;

  const mergeGlobalMaps = (data: {
    filesById?: typeof filesById;
    codeHtmlsByPostId?: typeof codeHtmlsByPostId;
    paywallsByPostId?: typeof paywallsByPostId;
    lockedPaywallsByPostId?: typeof lockedPaywallsByPostId;
  }) => {
    if (data.filesById) addFilesById(data.filesById);
    if (data.codeHtmlsByPostId) addCodeHtmlsByPostId(data.codeHtmlsByPostId);
    if (data.paywallsByPostId) addPaywallsByPostId(data.paywallsByPostId);
    if (data.lockedPaywallsByPostId) {
      addLockedPaywallsByPostId(data.lockedPaywallsByPostId);
    }
  };

  useEffect(() => {
    if (!initialPosts || !(initialPosts instanceof Promise)) return;
    initialPosts
      .then((data) => {
        if (!data?.items) return;
        setPosts(data.items);
        setPostsCursor(data.cursor ?? null);
        mergeGlobalMaps(data);
      })
      .catch((error) => console.error(error));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPosts]);

  const morePostsList = () => {
    if (isLoading || !postsCursor) return;
    setIsLoading(true);
    postsList({
      authorId: authorData.id,
      orderBy: 'desc',
      limit: 40,
      cursor: postsCursor,
    })
      .then(({ ok, data }) => {
        if (ok === false) {
          return console.error(data.error?.message || 'Post list fetch failed');
        }
        if (!data.items) return;
        setPosts((prev) => [...(prev ?? []), ...data.items]);
        setPostsCursor(data.cursor || null);
        mergeGlobalMaps(data);
      })
      .catch((error) => console.error(error))
      .finally(() => {
        setIsLoading(false);
      });
  };

  const { observerTarget } = useObserver(posts ?? [], morePostsList, {
    threshold: 1,
    rootMargin: '50px',
  });

  const errorMessage = useMemo(() => STUB_MESSAGES.noPosts, []);

  return (
    <div className="flex h-full w-full justify-center">
      <div className="@container relative bottom-2 flex h-full w-full max-w-142 flex-col gap-5">
        <UserPostsHeader authorData={authorData} />

        <UserPinnedPosts
          onCommentClick={handleCommentOpen}
          onImageClick={handleImageClick}
          onRefreshFile={refreshFile}
          className={cn('mt-1.5', {
            'px-4 pb-2': pinnedPosts?.items?.length === 1,
          })}
          itemClassName={cn({ 'w-[536px]': pinnedPosts?.items?.length === 1 })}
        />

        <div className="flex h-full w-full flex-col gap-8 px-1">
          {posts?.map((post) => (
            <Link key={post.id} to={getPostPath(post)}>
              <PostItem
                post={post}
                filesById={filesById}
                codeHtmlsById={codeHtmlsByPostId[post.id] || {}}
                paywallsByKey={paywallsByPostId[post.id] || {}}
                lockedPaywallsByKey={lockedPaywallsByPostId[post.id] || {}}
                onCommentClick={handleCommentOpen}
                onImageClick={handleImageClick}
                onRefreshFile={refreshFile}
                canPin={canPin}
                pinScope="user"
                showChannel={true}
              />
            </Link>
          ))}
          {(!posts || isLoading) && <PostSkeleton />}
          {posts?.length === 0 && !isLoading && (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {errorMessage}
            </p>
          )}
          {observerTarget && postsCursor && (
            <div ref={observerTarget} className="relative bottom-200 h-px w-px" />
          )}
        </div>
      </div>
    </div>
  );
}
