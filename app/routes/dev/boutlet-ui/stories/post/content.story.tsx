import { useState } from 'react';

import { PostBlockRenderer } from '~/components/domain/post/renderer/post-block-renderer';
import { Button } from '~/components/ui/primitives/button';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';
import { code, embed, html, table, text } from './fixtures';

export function PostCodeStory() {
  const [clipped, setClipped] = useState(false);
  return (
    <>
      <StorySection
        title="코드와 복사"
        description="파일명, 언어, 긴 코드를 표시합니다. 복사 버튼은 전체 원문을 복사합니다."
      >
        <StoryControls>
          <Button
            appearance="soft"
            tone="neutral"
            aria-pressed={clipped}
            onClick={() => setClipped(!clipped)}
          >
            높이 제한: {clipped ? '사용' : '사용 안 함'}
          </Button>
        </StoryControls>
        <PreviewCanvas>
          <PostBlockRenderer
            block={code}
            clip={clipped ? { maxHeight: 150 } : undefined}
          />
        </PreviewCanvas>
      </StorySection>
      <StorySection title="긴 한 줄과 빈 코드">
        <PreviewCanvas>
          <PostBlockRenderer
            block={{
              ...code,
              id: 'long-code',
              code: `const description = "${'긴 코드도 가로로 확인할 수 있어요. '.repeat(14)}";`,
            }}
          />
          <PostBlockRenderer
            block={{
              ...code,
              id: 'empty-code',
              filename: undefined,
              language: undefined,
              code: '',
            }}
          />
        </PreviewCanvas>
      </StorySection>
    </>
  );
}

export function PostTableStory() {
  const [clipped, setClipped] = useState(false);
  const [width, setWidth] = useState('full');
  return (
    <>
      <StorySection
        title="표와 스크롤"
        description="좁은 본문에서는 가로 스크롤을 확인하고, 높이 제한을 켜면 표의 처음 부분만 표시합니다."
      >
        <StoryControls>
          <StorySelectControl
            label="본문 폭"
            options={[
              { label: '전체', value: 'full' },
              { label: '모바일', value: 'narrow' },
            ]}
            value={width}
            onValueChange={setWidth}
          />
          <Button
            appearance="soft"
            tone="neutral"
            aria-pressed={clipped}
            onClick={() => setClipped(!clipped)}
          >
            높이 제한: {clipped ? '사용' : '사용 안 함'}
          </Button>
        </StoryControls>
        <PreviewCanvas>
          <div
            className="mx-auto max-w-full"
            style={{ width: width === 'narrow' ? 340 : undefined }}
          >
            <PostBlockRenderer
              block={table}
              clip={clipped ? { maxHeight: 180 } : undefined}
            />
          </div>
        </PreviewCanvas>
      </StorySection>
      <StorySection title="빈 표와 셀 서식">
        <PreviewCanvas>
          <PostBlockRenderer
            block={{
              ...table,
              id: 'empty-table',
              headers: undefined,
              rows: [],
              caption: undefined,
            }}
          />
          <PostBlockRenderer
            block={{
              ...table,
              id: 'styled-table',
              headers: undefined,
              rows: [
                {
                  cells: [
                    {
                      content: text('강조한 셀'),
                      props: { backgroundColor: 'yellow', textColor: 'brown' },
                    },
                    { content: text('가운데 정렬'), props: { textAlign: 'center' } },
                    { content: text('오른쪽 정렬'), props: { textAlign: 'right' } },
                  ],
                },
              ],
            }}
          />
        </PreviewCanvas>
      </StorySection>
    </>
  );
}

export function PostEmbedStory() {
  return (
    <>
      <StorySection
        title="로컬 삽입 콘텐츠"
        description="외부 서비스를 호출하지 않는 사용자 지정 HTML 예시입니다."
      >
        <PreviewCanvas>
          <PostBlockRenderer block={embed} />
        </PreviewCanvas>
      </StorySection>
      <StorySection title="링크 대체 표시">
        <PreviewCanvas>
          <PostBlockRenderer
            block={{
              ...embed,
              html: undefined,
              url: '/__bui/post/document',
              title: '문서 예시 열기',
            }}
          />
        </PreviewCanvas>
      </StorySection>
      <StorySection title="콘텐츠 없음">
        <PreviewCanvas>
          <PostBlockRenderer block={{ ...embed, html: undefined, url: undefined }} />
        </PreviewCanvas>
      </StorySection>
    </>
  );
}

export function PostHtmlStory() {
  return (
    <>
      <StorySection
        title="HTML 본문"
        description="허용한 HTML 서식으로 저장된 내용을 렌더링합니다."
      >
        <PreviewCanvas>
          <PostBlockRenderer block={html} />
        </PreviewCanvas>
      </StorySection>
      <StorySection title="빈 콘텐츠">
        <PreviewCanvas>
          <PostBlockRenderer block={{ ...html, html: '' }} />
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
