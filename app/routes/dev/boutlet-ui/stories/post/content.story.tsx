import { useState } from 'react';

import { PostBlockRenderer } from '~/components/domain/post/renderer/post-block-renderer';
import { Button } from '~/components/ui/primitives/button';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';
import { ThemeToggle } from '../../components/theme-toggle';
import {
  type CodeSampleLanguage,
  type CodeSampleLength,
  codeSamples,
  getCodeSample,
} from './code-highlight-fixtures';
import generatedCodeHtml from './code-highlight-fixtures.generated.json';
import { code, embed, html, table, text } from './fixtures';

const codeViewModes = [
  { label: '서버 생성 결과', value: 'server' },
  { label: '브라우저 Worker', value: 'worker' },
  { label: '일반 텍스트', value: 'plain' },
] as const;
type CodeViewMode = (typeof codeViewModes)[number]['value'];
const codeLanguageOptions = (Object.keys(codeSamples) as CodeSampleLanguage[]).map(
  (value) => ({ label: codeSamples[value].label, value }),
);

function CodePreview({
  sample,
  mode,
  clipped,
  scope,
}: {
  sample: ReturnType<typeof getCodeSample>;
  mode: CodeViewMode;
  clipped: boolean;
  scope: string;
}) {
  const block = { ...sample, id: `${scope}-${sample.id}`, type: 'code' as const };
  const serverHtml = generatedCodeHtml.htmlByFixtureId[sample.id];

  return (
    <PostBlockRenderer
      block={block}
      assets={
        mode === 'server' && serverHtml
          ? { codeHtmlsById: { [block.id]: serverHtml } }
          : undefined
      }
      presentation={{ codeHighlight: mode === 'plain' ? 'plain' : 'auto' }}
      clip={clipped ? { maxHeight: 180 } : undefined}
    />
  );
}

export function PostCodeStory() {
  const [clipped, setClipped] = useState(false);
  const [language, setLanguage] = useState<CodeSampleLanguage>('typescript');
  const [length, setLength] = useState<CodeSampleLength>('short');
  const [mode, setMode] = useState<CodeViewMode>('server');
  const [width, setWidth] = useState('720');
  const sample = getCodeSample(language, length);

  return (
    <>
      <StorySection
        title="구문 강조와 원문"
        description="서버에서 미리 생성한 HTML, 브라우저 Worker의 자동 강조, 일반 텍스트 표시를 비교합니다. 복사 버튼은 표시 방식과 관계없이 전체 원문을 복사합니다."
      >
        <StoryControls>
          <StorySelectControl<CodeSampleLanguage>
            label="코드 언어"
            options={codeLanguageOptions}
            value={language}
            onValueChange={setLanguage}
          />
          <StorySelectControl<CodeSampleLength>
            label="코드 길이"
            options={[
              { label: '짧은 코드', value: 'short' },
              { label: '긴 코드', value: 'long' },
            ]}
            value={length}
            onValueChange={setLength}
          />
          <StorySelectControl<CodeViewMode>
            label="표시 방식"
            options={codeViewModes}
            value={mode}
            onValueChange={setMode}
          />
          <StorySelectControl
            label="본문 폭"
            options={[
              { label: '넓게 · 720px', value: '720' },
              { label: '좁게 · 320px', value: '320' },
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
          <div className="grid content-start gap-2">
            <span className="text-xs font-medium text-muted-foreground">테마</span>
            <ThemeToggle />
          </div>
        </StoryControls>
        <p className="mb-3 text-sm leading-6 text-muted-foreground">
          {mode === 'server'
            ? '서버 생성 결과는 실제 서버 하이라이터로 생성해 저장한 정적 fixture입니다.'
            : mode === 'worker'
              ? '서버 HTML 없이 원문을 먼저 표시하고 브라우저 Worker의 강조 결과를 적용합니다.'
              : '구문 강조를 사용하지 않고 원문만 표시합니다.'}
          {(language === 'unknown' || language === 'plain') &&
            ' 이 언어는 모든 방식에서 일반 텍스트로 표시됩니다.'}
        </p>
        <PreviewCanvas>
          <div className="mx-auto max-w-full" style={{ width: Number(width) }}>
            <CodePreview
              key={`${sample.id}-${mode}`}
              sample={sample}
              mode={mode}
              clipped={clipped}
              scope="playground"
            />
          </div>
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="동일한 코드 비교"
        description="위에서 선택한 언어, 길이, 폭과 높이 제한을 세 방식에 동일하게 적용합니다. Worker 예시가 중복되어도 같은 원문을 사용하므로 요청 공유 동작을 함께 확인할 수 있습니다."
      >
        <div className="grid gap-5">
          {codeViewModes.map((comparison) => (
            <div key={comparison.value}>
              <h3 className="mb-2 text-sm font-semibold">{comparison.label}</h3>
              <PreviewCanvas>
                <div className="mx-auto max-w-full" style={{ width: Number(width) }}>
                  <CodePreview
                    key={sample.id}
                    sample={sample}
                    mode={comparison.value}
                    clipped={clipped}
                    scope={`compare-${comparison.value}`}
                  />
                </div>
              </PreviewCanvas>
            </div>
          ))}
        </div>
      </StorySection>
      <StorySection
        title="빈 코드"
        description="코드가 없어도 파일 표시와 복사 동작이 깨지지 않아야 합니다."
      >
        <PreviewCanvas>
          <PostBlockRenderer
            block={{
              ...code,
              id: 'empty-code',
              filename: undefined,
              language: undefined,
              code: '',
            }}
            presentation={{ codeHighlight: 'plain' }}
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
