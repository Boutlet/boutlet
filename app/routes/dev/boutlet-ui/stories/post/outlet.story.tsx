import { useState } from 'react';

import type { OutletProduct, OutletSectionProduct } from '~/lib/outlet/outlet.types';
import { OutletCard } from '~/routes/pages/outlet/outlet-card';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

const sample: OutletSectionProduct = {
  id: 'outlet-story-section',
  salesCount: 0,
  rankingCount: 0,
  post: {
    id: 'outlet-story-post',
    title: '자료를 비교하며 더 나은 질문을 만드는 방법',
    lang: 'KO',
    categories: ['crypto'],
  },
  author: { id: 'outlet-story-author', name: '진', handle: 'jin', avatarUrl: null },
  publishedAt: '2026-11-11T03:00:00.000Z',
  section: {
    id: 'outlet-story-section',
    key: 'research-notes',
    title: '리서치 자료를 검증하는 워크시트',
    description:
      '출처와 관찰 시점을 함께 남기고, 확인된 사실과 가정을 분리하는 질문 모음이에요.',
    thumbnailUrl: null,
    preview: {
      version: 2,
      density: 'medium',
      truncated: false,
      items: [
        { type: 'heading', size: 2 },
        { type: 'paragraph', size: 3 },
        { type: 'table', size: 3 },
        { type: 'paragraph', size: 2 },
      ],
    },
    priceDisplay: '12',
    priceAtomic: '12000000000000000000',
    tokenSymbol: 'BOUT',
    network: 'eip155:91342',
    saleEndsAt: null,
    isPurchased: false,
    canRead: false,
    purchasedAt: null,
    status: 'selling',
  },
};

export function OutletStory() {
  const [language, setLanguage] = useState<'ko' | 'en' | 'ja'>('ko');
  const [width, setWidth] = useState<'mobile' | 'desktop'>('desktop');
  const [state, setState] = useState<
    'selling' | 'grid' | 'purchased' | 'ended' | 'revoked' | 'unavailable'
  >('grid');
  const first = { ...sample.section };
  const item: OutletSectionProduct = { ...sample, section: first };
  const purchased = ['purchased', 'ended', 'revoked', 'unavailable'].includes(state);
  if (purchased) {
    first.isPurchased = true;
    first.canRead = state !== 'revoked' && state !== 'unavailable';
    first.purchasedAt = '2026-11-11T05:00:00.000Z';
  }
  if (state === 'ended') first.status = 'ended';
  if (state === 'unavailable') {
    item.post = null;
    item.author = null;
    Object.assign(first, {
      key: null,
      title: null,
      description: null,
      thumbnailUrl: null,
      preview: null,
      status: 'unavailable',
    });
  }
  const items: OutletProduct[] =
    state === 'grid'
      ? [
          ['research-notes', '리서치 자료를 검증하는 워크시트', '12'],
          ['checklist', '공개 자료 확인 체크리스트', '6'],
          ['interview', '사용자 인터뷰의 핵심 질문', '8'],
          ['analysis', '관찰한 데이터를 비교하는 방법', '3'],
        ].map(([key, title, price], index) => ({
          ...item,
          id: `outlet-story-section-${index}`,
          section: {
            ...first,
            id: `outlet-story-section-${index}`,
            key,
            title,
            priceDisplay: price,
            priceAtomic: `${price}000000000000000000`,
          },
        }))
      : [item];

  return (
    <StorySection
      title="아울렛 · 디지털 콘텐츠 상품"
      description="유료 구간 하나를 상품 하나로 표시합니다. 상품 그리드·구매 완료·판매 종료·권한 회수 상태를 확인합니다. 예시 링크는 이동하지 않고 실제 결제도 실행하지 않습니다."
    >
      <StoryControls className="grid-cols-1 t:grid-cols-3">
        <StorySelectControl<'ko' | 'en' | 'ja'>
          label="언어"
          value={language}
          onValueChange={setLanguage}
          options={[
            { value: 'ko', label: '한국어' },
            { value: 'en', label: 'English' },
            { value: 'ja', label: '日本語' },
          ]}
        />
        <StorySelectControl<'mobile' | 'desktop'>
          label="폭"
          value={width}
          onValueChange={setWidth}
          options={[
            { value: 'mobile', label: '모바일 · 320px' },
            { value: 'desktop', label: '데스크톱 · 4열 그리드' },
          ]}
        />
        <StorySelectControl<
          'selling' | 'grid' | 'purchased' | 'ended' | 'revoked' | 'unavailable'
        >
          label="상태"
          value={state}
          onValueChange={setState}
          options={[
            { value: 'selling', label: '판매 중' },
            { value: 'grid', label: '같은 포스트 · 구간별 4개 상품' },
            { value: 'purchased', label: '구매 완료' },
            { value: 'ended', label: '판매 종료 · 열람 가능' },
            { value: 'revoked', label: '구매 완료 · 권한 없음' },
            { value: 'unavailable', label: '콘텐츠 이용 불가' },
          ]}
        />
      </StoryControls>
      <PreviewCanvas className="p-3 t:p-6">
        <div
          className="@container mx-auto w-full"
          style={{ maxWidth: width === 'mobile' ? 320 : state === 'grid' ? 1440 : 360 }}
          onClickCapture={(event) => {
            if ((event.target as HTMLElement).closest('a')) event.preventDefault();
          }}
        >
          <div className="grid grid-cols-1 gap-5 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
            {items.map((product) => (
              <OutletCard
                key={product.id}
                product={product}
                language={language}
                library={purchased}
              />
            ))}
          </div>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
