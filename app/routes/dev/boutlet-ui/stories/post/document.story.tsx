import { useState } from 'react';

import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import type { PostPresentationOptions } from '~/components/domain/post/renderer/types/post-renderer.types';
import { Button } from '~/components/ui/primitives/button';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';
import {
  checklistDocument,
  codeDocument,
  document,
  filesById,
  longTextDocument,
  shortDocument,
  tableDocument,
} from './fixtures';
import {
  inlineLinkDocument,
  inlineLinkTranslations,
} from './inline-link-localization-fixtures';

type Variant = NonNullable<PostPresentationOptions['variant']>;
type ContentLocale = 'source' | 'ko' | 'en' | 'ja';
const examples = {
  mixed: document,
  short: shortDocument,
  'long-text': longTextDocument,
  table: tableDocument,
  code: codeDocument,
  checklist: checklistDocument,
  'translated-links': inlineLinkDocument,
};
type DocumentExample = keyof typeof examples;

export function PostDocumentStory() {
  const [example, setExample] = useState<DocumentExample>('mixed');
  const [variant, setVariant] = useState<Variant>('feed');
  const [width, setWidth] = useState('520');
  const [lines, setLines] = useState('8');
  const [clamped, setClamped] = useState(true);
  const [showExpand, setShowExpand] = useState(true);
  const [locale, setLocale] = useState<ContentLocale>('en');

  return (
    <StorySection
      title="문서와 피드 미리보기"
      description="여러 블록이 섞인 문서를 폭과 테마별로 확인합니다. 펼친 뒤 다른 문서로 바꾸면 새 문서의 미리보기가 다시 적용됩니다."
    >
      <StoryControls>
        <StorySelectControl<DocumentExample>
          label="문서 예시"
          options={[
            { label: '모든 블록', value: 'mixed' },
            { label: '짧은 문서', value: 'short' },
            { label: '긴 첫 문단', value: 'long-text' },
            { label: '긴 표 하나', value: 'table' },
            { label: '긴 코드 하나', value: 'code' },
            { label: '긴 체크리스트 하나', value: 'checklist' },
            { label: '링크 텍스트 번역', value: 'translated-links' },
          ]}
          value={example}
          onValueChange={setExample}
        />
        {example === 'translated-links' && (
          <StorySelectControl<ContentLocale>
            label="본문 언어"
            options={[
              { label: '원문 보기', value: 'source' },
              { label: '한국어', value: 'ko' },
              { label: 'English', value: 'en' },
              { label: '日本語', value: 'ja' },
            ]}
            value={locale}
            onValueChange={setLocale}
          />
        )}
        <StorySelectControl<Variant>
          label="표시 위치"
          options={[
            { label: '상세 본문', value: 'article' },
            { label: '피드', value: 'feed' },
          ]}
          value={variant}
          onValueChange={setVariant}
        />
        <StorySelectControl
          label="본문 폭"
          options={['320', '520', '720'].map((value) => ({ label: `${value}px`, value }))}
          value={width}
          onValueChange={setWidth}
        />
        <StorySelectControl
          label="미리보기 줄 수"
          options={['4', '8', '12', '20'].map((value) => ({
            label: `${value}줄`,
            value,
          }))}
          value={lines}
          onValueChange={setLines}
        />
        <Button
          appearance="soft"
          tone="neutral"
          aria-pressed={clamped}
          onClick={() => setClamped(!clamped)}
        >
          미리보기: {clamped ? '사용' : '사용 안 함'}
        </Button>
        <Button
          appearance="soft"
          tone="neutral"
          aria-pressed={showExpand}
          onClick={() => setShowExpand(!showExpand)}
        >
          펼치기 버튼: {showExpand ? '표시' : '숨김'}
        </Button>
      </StoryControls>
      <PreviewCanvas>
        <div className="mx-auto max-w-full" style={{ width: Number(width) }}>
          <PostDocumentRenderer
            document={examples[example]}
            assets={{ filesById }}
            translation={
              example === 'translated-links'
                ? {
                    byBlockId: inlineLinkTranslations,
                    postLang: 'ko',
                    locale: locale === 'source' ? null : locale,
                  }
                : undefined
            }
            presentation={{ variant, mentionMode: 'none' }}
            media={{ maxHeight: 360, linkPreviewMaxHeight: 180 }}
            clamp={
              clamped
                ? {
                    lines: Number(lines),
                    showExpand,
                  }
                : false
            }
          />
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
