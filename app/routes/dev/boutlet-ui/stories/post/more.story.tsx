import { useMemo, useRef, useState } from 'react';

import type {
  PostMenuTarget,
  PostMenuViewer,
} from '~/components/domain/post/post-item/components/post-more-context';
import { PostMoreMenu } from '~/components/domain/post/post-item/components/post-more-menu';
import {
  type PostMoreActions,
  PostMoreProvider,
} from '~/components/domain/post/post-item/components/post-more-provider';
import { Avatar } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import { Switch } from '~/components/ui/primitives/switch';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';

const author = { displayName: '키토', handle: 'kitto' };
const posts: PostMenuTarget[] = [
  {
    id: 'more-preview-one',
    authorId: 'more-preview-author',
    author,
    title: '생각을 나누는 작은 공간',
    previewText:
      '포스트 우측 위의 더 보기 메뉴에서 링크 복사, 수정, 삭제, 차단과 신고를 확인해보세요.',
  },
  {
    id: 'more-preview-two',
    authorId: 'more-preview-author',
    author,
    title: '같은 작성자의 두 번째 포스트',
    previewText: '사용자 차단을 확인하면 이 작성자의 두 포스트가 함께 숨겨져요.',
  },
  {
    id: 'more-preview-three',
    authorId: 'more-preview-third-author',
    author: { displayName: '지민', handle: 'jimin' },
    title: '다른 작성자의 포스트',
    previewText: '다른 사람의 포스트는 차단 후에도 피드에 남아 있어요.',
  },
];
const viewers = {
  owner: { id: 'more-preview-author' },
  other: { id: 'more-preview-other' },
  guest: null,
} satisfies Record<string, PostMenuViewer>;
type ViewerRole = keyof typeof viewers;
const roles: { value: ViewerRole; label: string }[] = [
  { value: 'owner', label: '작성자' },
  { value: 'other', label: '다른 사용자' },
  { value: 'guest', label: '게스트' },
];

export function PostMoreStory() {
  const [role, setRole] = useState<ViewerRole>('owner');
  const [version, setVersion] = useState(0);
  const [fail, setFail] = useState(false);
  const [editCallback, setEditCallback] = useState(false);
  const failNext = useRef(false);
  const [pending, setPending] = useState(false);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [blockedAuthors, setBlockedAuthors] = useState<string[]>([]);
  const [status, setStatus] = useState(
    '더 보기 버튼에 포커스를 두고 Enter 또는 방향키로 메뉴를 열어보세요.',
  );
  const actions = useMemo<PostMoreActions>(() => {
    const request = async (
      label: string,
      signal: AbortSignal,
      optimistic?: () => () => void,
    ) => {
      const shouldFail = failNext.current;
      failNext.current = false;
      setFail(false);
      setPending(true);
      setStatus(`${label} 처리 중이에요.`);
      const rollback = optimistic?.();
      try {
        await new Promise<void>((resolve) => setTimeout(resolve, 650));
        signal.throwIfAborted();
        if (shouldFail)
          throw new Error('연결이 끊겼어요. 같은 창에서 다시 시도해주세요.');
        setStatus(`${label} 요청을 처리했어요.`);
      } catch (error) {
        if (!signal.aborted) {
          rollback?.();
          setStatus(
            '요청에 실패해 숨긴 포스트를 복원했어요. 확인 버튼으로 다시 시도할 수 있어요.',
          );
        }
        throw error;
      } finally {
        if (!signal.aborted) setPending(false);
      }
    };
    return {
      remove: (post, signal) =>
        request('삭제', signal, () => {
          setRemovedIds((current) => [...current, post.id]);
          return () => setRemovedIds((current) => current.filter((id) => id !== post.id));
        }),
      block: (post, signal) =>
        request('차단', signal, () => {
          setBlockedAuthors((current) => [...current, post.authorId]);
          return () =>
            setBlockedAuthors((current) => current.filter((id) => id !== post.authorId));
        }),
      report: async (_post, reason, signal) => {
        await request('신고', signal);
        setStatus(`신고를 접수했어요. 사유: ${reason}`);
      },
    };
  }, []);
  const reset = (nextRole = role) => {
    setRole(nextRole);
    setVersion((value) => value + 1);
    setRemovedIds([]);
    setBlockedAuthors([]);
    failNext.current = false;
    setFail(false);
    setStatus('포스트를 복원했어요. 메뉴를 열어 선택한 역할의 동작을 확인해보세요.');
  };
  const visiblePosts = posts.filter(
    (post) => !removedIds.includes(post.id) && !blockedAuthors.includes(post.authorId),
  );

  return (
    <StorySection
      title="포스트 더 보기"
      description="실제 메뉴와 확인창을 로컬 데이터로 확인합니다. 모든 역할에서 최상단 링크 복사는 현재 사이트의 포스트 URL을 클립보드에 복사합니다. 응답은 650ms 지연되며 실제 API를 호출하지 않습니다. 삭제·차단 중 행이 사라져도 확인창은 유지되고, 실패하면 행이 복원됩니다."
    >
      <StoryControls>
        {roles.map(({ value, label }) => (
          <Button
            key={value}
            size="sm"
            appearance={role === value ? 'soft' : 'outline'}
            tone={role === value ? 'brand' : 'neutral'}
            aria-pressed={role === value}
            disabled={pending}
            onClick={() => reset(value)}
          >
            {label}
          </Button>
        ))}
        <Button size="sm" appearance="ghost" disabled={pending} onClick={() => reset()}>
          포스트 복원
        </Button>
        <label htmlFor="post-more-story-fail" className="flex items-center gap-2 text-sm">
          <Switch
            id="post-more-story-fail"
            checked={fail}
            disabled={pending}
            onCheckedChange={(value) => {
              failNext.current = value;
              setFail(value);
            }}
          />
          다음 요청 실패
        </label>
        <label htmlFor="post-more-story-edit" className="flex items-center gap-2 text-sm">
          <Switch
            id="post-more-story-edit"
            checked={editCallback}
            disabled={pending}
            onCheckedChange={setEditCallback}
          />
          수정 콜백 연결
        </label>
      </StoryControls>
      <PreviewCanvas>
        <div className="mx-auto w-full max-w-xl">
          <PostMoreProvider
            key={`${role}:${version}`}
            viewer={viewers[role]}
            actions={actions}
            onEdit={
              editCallback
                ? (post) =>
                    setStatus(
                      `“${post.title}” 수정 콜백을 실행했어요. 이 미리보기는 편집기를 열지 않습니다.`,
                    )
                : undefined
            }
          >
            <div className="space-y-3" aria-busy={pending}>
              {visiblePosts.map((post) => (
                <article
                  key={post.id}
                  data-slot="post-more-story-row"
                  data-post-id={post.id}
                  className="space-y-4 rounded-2xl border border-border-subtle bg-surface-raised p-5"
                >
                  <header className="flex items-center gap-3">
                    <Avatar
                      size="sm"
                      fallback={post.author?.displayName?.slice(0, 1)}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="truncate font-medium">
                        {post.author?.displayName}
                        <span className="ml-2 font-normal text-muted-foreground">
                          @{post.author?.handle}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">일상 · 미리보기</p>
                    </div>
                    <PostMoreMenu post={post} />
                  </header>
                  <div className="space-y-2">
                    <h3 className="font-semibold">{post.title}</h3>
                    <p className="text-sm leading-6 text-muted-foreground">
                      {post.previewText}
                    </p>
                  </div>
                </article>
              ))}
              {visiblePosts.length === 0 && (
                <p className="rounded-2xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
                  표시할 포스트가 없어요. 포스트 복원으로 다시 확인할 수 있어요.
                </p>
              )}
            </div>
            <p
              role="status"
              className="mt-4 text-sm leading-6 wrap-anywhere text-muted-foreground"
            >
              {status}
            </p>
          </PostMoreProvider>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            Esc로 메뉴나 확인창을 닫고 포커스가 돌아오는지 확인해보세요. 다음 요청 실패는
            한 번만 적용되어 같은 창에서 재시도할 수 있어요. 마크다운 항목은 선택한
            포스트의 링크를 새 탭으로 엽니다.
          </p>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
