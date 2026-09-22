import { useState } from 'react';

import type { SafePost } from '~/common/types/data.types';
import { PostArticleItem, PostItem } from '~/components/domain/post/post-item';
import { Button } from '~/components/ui/primitives/button';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { IMAGE_URL } from './fixtures';

const post = {
  id: 'article-preview',
  type: 'ARTICLE',
  authorId: 'article-author',
  title: '에이전트가 조사하고, 사람이 편집하는 리서치',
  previewText:
    '에이전트가 조사하고, 사람이 편집하는 리서치\n수집은 자동화할 수 있어도 판단까지 맡길 수 있을까요? 출처를 추적하고 서로 다른 해석을 남기는 협업 방식을 정리했습니다.',
  i18n: null,
  thumbnailFileId: 'article-cover',
  thumbnailFile: {
    renderCache: {
      version: 1,
      preview: { url: IMAGE_URL },
      original: { blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj' },
    },
  },
  author: { displayName: '지윤', handle: 'jiyoon', currentAvatar: null },
  channel: { name: '리서치' },
  publishedAt: '2026-09-15T00:00:00.000Z',
  viewCount: 640,
  commentCount: 4,
  reactionCount: 28,
  bookmarkCount: 0,
  reactions: [],
  reactionSummary: { byKind: { LIKE: 18, INSIGHTFUL: 10 }, total: 28, myKinds: [] },
} as unknown as SafePost;

export function PostArticleStory() {
  const [thumbnail, setThumbnail] = useState(true);
  const [narrow, setNarrow] = useState(false);
  const [message, setMessage] = useState('');
  const [plain, setPlain] = useState(false);
  return (
    <StorySection
      title="아티클 피드 카드"
      description="썸네일, 제목·설명, 작성자 정보와 액션 순서로 표시합니다."
    >
      <StoryControls>
        <Button
          size="sm"
          appearance="outline"
          aria-pressed={!thumbnail}
          onClick={() => setThumbnail((value) => !value)}
        >
          썸네일 없이 보기
        </Button>
        <Button
          size="sm"
          appearance="outline"
          aria-pressed={narrow}
          onClick={() => setNarrow((value) => !value)}
        >
          좁은 카드
        </Button>
        <Button
          size="sm"
          appearance="outline"
          aria-pressed={plain}
          onClick={() => setPlain((value) => !value)}
        >
          일반 포스트로 보기
        </Button>
      </StoryControls>
      <PreviewCanvas>
        <div className={`mx-auto w-full ${narrow ? 'max-w-75' : 'max-w-xl'}`}>
          {plain ? (
            <PostItem
              post={{ ...post, type: 'NOTE' } as SafePost}
              language="ko"
              resources={{
                filesById: {},
                linkPreviewsById: {},
                codeHtmlsByPostId: {},
                paywallsByPostId: {},
                lockedPaywallsByPostId: {},
              }}
              refreshFiles={async () => undefined}
              expanded={false}
              onExpandedChange={() => undefined}
              onCommentClick={() => setMessage('댓글 버튼을 눌렀어요.')}
            />
          ) : (
            <PostArticleItem
              post={
                thumbnail ? post : { ...post, thumbnailFileId: null, thumbnailFile: null }
              }
              language="ko"
              onCommentClick={() => setMessage('댓글 버튼을 눌렀어요.')}
            />
          )}
          {message && (
            <p role="status" className="mt-3 text-sm text-muted-foreground">
              {message}
            </p>
          )}
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
