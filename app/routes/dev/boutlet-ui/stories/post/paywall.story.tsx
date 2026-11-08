import { useMemo, useState } from 'react';

import {
  buildPaywallReaderExample,
  type PaywallReaderExampleLocale,
  type PaywallReaderExampleVariant,
} from '~/common/fixtures/paywall-reader-examples';
import {
  PaywallReaderExample,
  type PaywallReaderExampleSale,
  type PaywallReaderExampleState,
} from '~/components/domain/post/paywall/paywall-reader-example';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type ExampleWidth = 'mobile' | 'feed' | 'article';

export function PostPaywallStory() {
  const [language, setLanguage] = useState<PaywallReaderExampleLocale>('ko');
  const [variant, setVariant] = useState<PaywallReaderExampleVariant>('thumbnail');
  const [width, setWidth] = useState<ExampleWidth>('article');
  const [initialState, setInitialState] = useState<PaywallReaderExampleState>('preview');
  const [sale, setSale] = useState<PaywallReaderExampleSale>('unlimited');
  const fixture = useMemo(
    () => buildPaywallReaderExample({ language, withThumbnail: variant === 'thumbnail' }),
    [language, variant],
  );

  return (
    <StorySection
      title="유료 구간 · 독자 화면"
      description="실제 결제 카드의 반응형 배치·안내 팝오버·단계 전환을 확인합니다. 구매 버튼은 로컬 예시에서만 다음 단계로 이동하며, 결제 확인 후 예시 본문이 열립니다. 구매 후 상세페이지는 본문 흐름을 유지하고, 피드는 유료 구간 헤더를 표시합니다."
    >
      <StoryControls className="grid-cols-1 t:grid-cols-2 d:grid-cols-3 x:grid-cols-5">
        <div className="min-w-0 space-y-2">
          <StorySelectControl<PaywallReaderExampleVariant>
            label="미리보기"
            value={variant}
            onValueChange={setVariant}
            options={[
              { label: '썸네일 있음', value: 'thumbnail' },
              { label: '썸네일 없음 · 본문 구조', value: 'structure' },
            ]}
          />
        </div>
        <div className="min-w-0 space-y-2">
          <StorySelectControl<ExampleWidth>
            label="화면 폭·문맥"
            value={width}
            onValueChange={setWidth}
            options={[
              { label: '모바일 · 320px', value: 'mobile' },
              { label: '피드 카드 · 360px', value: 'feed' },
              { label: '포스트 상세 · 768px', value: 'article' },
            ]}
          />
        </div>
        <div className="min-w-0 space-y-2">
          <StorySelectControl<PaywallReaderExampleLocale>
            label="표시 언어"
            value={language}
            onValueChange={setLanguage}
            options={[
              { label: '한국어', value: 'ko' },
              { label: 'English', value: 'en' },
              { label: '日本語', value: 'ja' },
            ]}
          />
        </div>
        <div className="min-w-0 space-y-2">
          <StorySelectControl<PaywallReaderExampleState>
            label="시작 상태"
            value={initialState}
            onValueChange={setInitialState}
            options={[
              { label: '구매 전', value: 'preview' },
              { label: '결제 자산 확인', value: 'options' },
              { label: '접근 확인 중', value: 'loading' },
              { label: '지갑 연결 중', value: 'connecting' },
              { label: '서명 승인 중', value: 'signing' },
              { label: '결제 확인 중', value: 'settle' },
              { label: '구매 상태 확인', value: 'recovery' },
              { label: '구매 완료', value: 'purchased' },
              { label: '작성자', value: 'author' },
              { label: '판매 종료', value: 'ended' },
              { label: '판매 종료 후 무료 공개', value: 'public' },
            ]}
          />
        </div>
        <div className="min-w-0 space-y-2">
          <StorySelectControl<PaywallReaderExampleSale>
            label="판매 기간"
            value={sale}
            onValueChange={setSale}
            options={[
              { label: '기간 제한 없음', value: 'unlimited' },
              { label: '판매 종료일 표시', value: 'deadline' },
              { label: '종료 후 무료 · 카드 기한 숨김', value: 'free-after' },
            ]}
          />
        </div>
      </StoryControls>
      <PreviewCanvas className="p-3 t:p-6">
        <div
          className="mx-auto w-full"
          style={{ maxWidth: width === 'mobile' ? 320 : width === 'feed' ? 360 : 768 }}
        >
          <PaywallReaderExample
            key={`${language}:${variant}:${width}:${initialState}:${sale}`}
            fixture={fixture}
            initialState={initialState}
            presentation={width === 'feed' ? 'feed' : 'article'}
            sale={sale}
          />
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
