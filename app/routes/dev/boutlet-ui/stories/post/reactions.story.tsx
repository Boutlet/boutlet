import { useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import { Switch } from '~/components/ui/primitives/switch';
import { REACTION_KINDS } from '~/lib/posts/reactions/reaction-meta';
import {
  applyReactionSelection,
  type ReactionSummary,
} from '~/lib/posts/reactions/reaction-summary';
import {
  PostReactionMenu,
  PostReactionMenuProvider,
} from '~/routes/pages/home/components/post-item/components/post-reaction-menu';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';

const initial: ReactionSummary = {
  total: 32,
  byKind: { LIKE: 18, LOVE: 6, INSIGHTFUL: 5, EYES: 3 },
  myKinds: ['INSIGHTFUL'],
};

export function PostReactionsStory() {
  const [summary, setSummary] = useState(initial);
  const [loggedIn, setLoggedIn] = useState(true);
  const [fail, setFail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <StorySection
      title="포스트 반응"
      description="종류별 집계, 여러 반응 선택, 취소 및 실패 복구를 확인합니다. 이 스토리는 실제 API를 호출하지 않습니다."
    >
      <StoryControls>
        <Button
          size="sm"
          appearance="outline"
          onClick={() => {
            setSummary(initial);
            setError(null);
          }}
        >
          기본 데이터
        </Button>
        <Button
          size="sm"
          appearance="outline"
          onClick={() => {
            setSummary({ total: 0, byKind: {}, myKinds: [] });
            setError(null);
          }}
        >
          반응 없음
        </Button>
        <Button
          size="sm"
          appearance="outline"
          onClick={() => {
            setSummary({
              total: 136,
              byKind: Object.fromEntries(
                REACTION_KINDS.map((kind, index) => [kind, 16 - index]),
              ),
              myKinds: ['LIKE', 'THANKS'],
            });
            setError(null);
          }}
        >
          16종 전체
        </Button>
        <label htmlFor="reaction-story-login" className="flex items-center gap-2 text-sm">
          <Switch
            id="reaction-story-login"
            checked={loggedIn}
            onCheckedChange={(next) => {
              setLoggedIn(next);
              setError(null);
              if (!next) setSummary((current) => ({ ...current, myKinds: [] }));
            }}
          />
          로그인 상태
        </label>
        <label
          htmlFor="reaction-story-failure"
          className="flex items-center gap-2 text-sm"
        >
          <Switch id="reaction-story-failure" checked={fail} onCheckedChange={setFail} />
          저장 실패
        </label>
      </StoryControls>
      <PreviewCanvas>
        <PostReactionMenuProvider>
          <div className="flex min-h-100 w-full items-center justify-center gap-8">
            <PostReactionMenu
              postId="reaction-preview"
              summary={summary}
              language="ko"
              loggedIn={loggedIn}
              onOpen={() => {}}
              error={error}
              onToggle={(kind) => {
                if (pending) return;
                const before = summary;
                setError(null);
                setSummary(
                  applyReactionSelection(summary, kind, !summary.myKinds.includes(kind)),
                );
                if (fail) {
                  setPending(true);
                  setTimeout(() => {
                    setSummary(before);
                    setError('반응을 저장하지 못했습니다. 다시 시도해 주세요.');
                    setPending(false);
                  }, 600);
                }
              }}
            />
          </div>
        </PostReactionMenuProvider>
      </PreviewCanvas>
    </StorySection>
  );
}
