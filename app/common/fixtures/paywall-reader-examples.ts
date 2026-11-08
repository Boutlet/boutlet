import type { PostDocumentV1 } from '../types/post-blocks-v1.types';
import type { PostPaywallPreview } from '../utils/paywall-structure-preview';

export const PAYWALL_READER_EXAMPLE_ID = 'docs-paywall-reader';
export type PaywallReaderExampleLocale = 'en' | 'ja' | 'ko';
export type PaywallReaderExampleVariant = 'thumbnail' | 'structure';

export type PaywallReaderExampleFixture = {
  id: string;
  language: PaywallReaderExampleLocale;
  variant: PaywallReaderExampleVariant;
  key: string;
  title: string;
  description: string;
  sandboxNotice: string;
  thumbnailUrl?: string;
  structurePreview: PostPaywallPreview;
  options: Array<{
    id: string;
    tokenSymbol: string;
    priceDisplay: string;
    network: string;
    caip: string;
    chainId: number;
    tokenDecimals: number;
    priceAtomic: string;
    isDefault: boolean;
  }>;
  /** Public example text, never an actual paid post or purchase response. */
  unlockedDocument: PostDocumentV1;
};

const copy = {
  en: {
    title: 'A checklist for comparing observations',
    description: 'A short example of organizing observations with the same criteria.',
    sandboxNotice:
      'Sandbox example: 10 BOUT on GIWA Sepolia. Checkout runs locally and makes no payment.',
    heading: 'Three things to check before comparing',
    paragraph:
      'Record the conditions first, then separate what you observed from what you inferred.',
    items: [
      'Use the same criteria for each observation.',
      'Link the source that supports each result.',
      'Keep unanswered questions beside your conclusion.',
    ],
  },
  ja: {
    title: '観察を比較するためのチェックリスト',
    description: '同じ基準で観察を整理する短いサンプルです。',
    sandboxNotice:
      'サンドボックス例：GIWA Sepolia の 10 BOUT。購入操作はローカルで完結し、決済は行いません。',
    heading: '比較する前に確認する三つのこと',
    paragraph: '最初に条件を記録し、観察したことと推測したことを分けて整理します。',
    items: [
      'それぞれの観察に同じ基準を使います。',
      '各結果を裏付ける資料を添えます。',
      '結論のそばに未解決の質問を残します。',
    ],
  },
  ko: {
    title: '관찰 기록을 비교하는 체크리스트',
    description: '관찰한 내용을 같은 기준으로 정리하는 짧은 예시예요.',
    sandboxNotice:
      '샌드박스 예시: GIWA Sepolia의 10 BOUT예요. 구매 과정은 이 화면에서만 진행되며 실제 결제는 없어요.',
    heading: '비교 전에 확인할 세 가지',
    paragraph: '조건을 먼저 기록한 다음, 직접 관찰한 내용과 추측한 내용을 나눠요.',
    items: [
      '각 관찰에 같은 기준을 적용해요.',
      '결과를 뒷받침하는 자료를 연결해요.',
      '아직 답하지 못한 질문을 결론 옆에 남겨요.',
    ],
  },
} as const;

/**
 * Shared by the interactive reader example and canonical docs Markdown fixtures.
 * No wallet, payment destination, receipt, private document or live API is used.
 */
export function buildPaywallReaderExample({
  language = 'ko',
  withThumbnail = true,
}: {
  language?: PaywallReaderExampleLocale;
  withThumbnail?: boolean;
} = {}): PaywallReaderExampleFixture {
  const localized = copy[language];
  if (!localized) throw new Error(`Unsupported paywall example locale: ${language}`);
  const variant = withThumbnail ? 'thumbnail' : 'structure';
  const id = `${PAYWALL_READER_EXAMPLE_ID}-${language}-${variant}`;
  const text = (value: string) => [{ type: 'text' as const, text: value }];
  return {
    id,
    language,
    variant,
    key: `${id}-section`,
    title: localized.title,
    description: localized.description,
    sandboxNotice: localized.sandboxNotice,
    ...(withThumbnail && { thumbnailUrl: '/docs/editor/observation.svg' }),
    structurePreview: {
      version: 2,
      density: 'short',
      truncated: false,
      items: [
        { type: 'heading', size: 1 },
        { type: 'paragraph', size: 1 },
        { type: 'list', size: 2 },
      ],
    },
    options: [
      {
        id: `${id}-bout`,
        tokenSymbol: 'BOUT',
        priceDisplay: '10',
        network: 'giwa-sepolia',
        caip: 'eip155:91342',
        chainId: 91342,
        tokenDecimals: 18,
        priceAtomic: '10000000000000000000',
        isDefault: true,
      },
    ],
    unlockedDocument: {
      version: 1,
      blocks: [
        {
          id: `${id}-heading`,
          type: 'heading',
          level: 2,
          content: text(localized.heading),
        },
        {
          id: `${id}-paragraph`,
          type: 'paragraph',
          content: text(localized.paragraph),
        },
        {
          id: `${id}-list`,
          type: 'list',
          kind: 'bullet',
          items: localized.items.map((value, index) => ({
            id: `${id}-item-${index}`,
            content: text(value),
          })),
        },
      ],
    },
  };
}
