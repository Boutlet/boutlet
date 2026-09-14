import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { Button } from '~/components/ui/primitives/button';
import { Switch } from '~/components/ui/primitives/switch';
import type { BookmarkState } from '~/lib/posts/bookmarks/bookmark-state';
import { PostBookmarksStore } from '~/lib/posts/bookmarks/post-bookmarks-store';
import { PostBookmarkButton } from '~/routes/pages/home/components/post-item/components/post-bookmark-button';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';

const POST_ID = 'bookmark-preview';

export function PostBookmarksStory() {
  const [scenario, setScenario] = useState({ saved: false, loggedIn: true });
  const [fail, setFail] = useState(false);
  const [buttonVersion, setButtonVersion] = useState(0);
  const initial = useMemo(
    () => ({
      bookmarked: scenario.loggedIn && scenario.saved,
      count: scenario.loggedIn && scenario.saved ? 1_001 : 1_000,
    }),
    [scenario],
  );
  const fixture = useMemo(
    () => createBookmarkFixture(initial, scenario.loggedIn),
    [initial, scenario.loggedIn],
  );
  const { store } = fixture;
  useEffect(() => fixture.setShouldFail(fail), [fixture, fail]);
  useEffect(() => () => store.reset(), [store]);
  const subscribe = useCallback(
    (listener: () => void) => store.subscribe(POST_ID, initial, listener),
    [store, initial],
  );
  const getSnapshot = useCallback(
    () => store.getSnapshot(POST_ID, initial),
    [store, initial],
  );
  const serverSnapshot = useMemo(() => ({ ...initial, error: null }), [initial]);
  const getServerSnapshot = useCallback(() => serverSnapshot, [serverSnapshot]);
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <StorySection
      title="포스트 북마크"
      description="실제 북마크 버튼과 상태 저장소로 즉시 반영, 연속 클릭, 실패 복구를 확인합니다. 응답은 600ms 지연되며 실제 API를 호출하지 않습니다."
    >
      <StoryControls>
        <Button
          size="sm"
          appearance="outline"
          onClick={() => {
            setScenario((current) => ({ ...current, saved: false }));
            setButtonVersion((version) => version + 1);
          }}
        >
          미저장으로 초기화
        </Button>
        <Button
          size="sm"
          appearance="outline"
          onClick={() => {
            setScenario((current) => ({ ...current, saved: true }));
            setButtonVersion((version) => version + 1);
          }}
        >
          저장됨으로 초기화
        </Button>
        <Button
          size="sm"
          appearance="outline"
          onClick={() => setButtonVersion((version) => version + 1)}
        >
          버튼 다시 마운트
        </Button>
        <label htmlFor="bookmark-story-login" className="flex items-center gap-2 text-sm">
          <Switch
            id="bookmark-story-login"
            checked={scenario.loggedIn}
            onCheckedChange={(loggedIn) =>
              setScenario((current) => ({ ...current, loggedIn }))
            }
          />
          로그인 상태
        </label>
        <label
          htmlFor="bookmark-story-failure"
          className="flex items-center gap-2 text-sm"
        >
          <Switch
            id="bookmark-story-failure"
            checked={fail}
            onCheckedChange={(next) => {
              fixture.setShouldFail(next);
              setFail(next);
            }}
          />
          저장 실패
        </label>
      </StoryControls>
      <PreviewCanvas>
        <div className="mx-auto w-full max-w-sm rounded-xl border border-border-subtle bg-surface p-4">
          <p className="mb-4 text-sm text-foreground">
            북마크 버튼을 연속으로 눌러보세요.
          </p>
          <div className="flex items-center gap-3 border-t border-border-subtle pt-3">
            <p className="text-xs text-muted-foreground" data-slot="bookmark-story-state">
              {state.bookmarked ? '저장됨' : '저장 안 됨'} ·{' '}
              {state.count.toLocaleString('ko')}개
            </p>
            <PostBookmarkButton
              key={buttonVersion}
              bookmarked={state.bookmarked}
              count={state.count}
              language="ko"
              onToggle={() => store.toggle(POST_ID, initial)}
              error={state.error}
            />
          </div>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}

function createBookmarkFixture(initial: BookmarkState, loggedIn: boolean) {
  let fail = false;
  const store = new PostBookmarksStore({
    viewerId: loggedIn ? 'bookmark-preview-user' : null,
    isCurrent: () => true,
    request: async (_postId, bookmarked, signal) => {
      const shouldFail = fail;
      await new Promise<void>((resolve) => setTimeout(resolve, 600));
      signal.throwIfAborted();
      if (shouldFail) throw new Error('북마크를 저장하지 못했어요. 다시 시도해 주세요.');
      return { bookmarked };
    },
    optimistic: (_postId, _bookmarked, request) => request(),
  });
  store.getSnapshot(POST_ID, initial);
  return {
    store,
    setShouldFail: (value: boolean) => {
      fail = value;
    },
  };
}
