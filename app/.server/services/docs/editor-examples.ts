import { createHash } from 'node:crypto';

import {
  buildPaywallReaderExample,
  type PaywallReaderExampleFixture,
} from '~/common/fixtures/paywall-reader-examples';
import type {
  InlineNode,
  PostBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import type {
  PostRenderAssets,
  RenderFile,
} from '~/components/domain/post/renderer/types/post-renderer.types';

import generatedMarkdown from './editor-examples.generated.json';

export const EDITOR_EXAMPLE_IDS = [
  'headings',
  'formatting',
  'quote',
  'lists',
  'code',
  'table',
  'divider',
  'image',
  'gallery',
  'video',
  'link',
  'youtube',
  'paywall',
  'paywall-no-thumbnail',
] as const;

export const EDITOR_EXAMPLE_LOCALES = ['ko', 'en', 'ja'] as const;
export type EditorExampleId = (typeof EDITOR_EXAMPLE_IDS)[number];
export type EditorExampleLocale = (typeof EDITOR_EXAMPLE_LOCALES)[number];

export type EditorExampleFixture = {
  id: EditorExampleId;
  label: string;
  document: PostDocumentV1;
  assets: PostRenderAssets;
  paywallPreview?: PaywallReaderExampleFixture;
};

export type EditorExample = EditorExampleFixture & { markdown: string };
export type EditorExampleMarkdownEntry = {
  fixtureHash: string;
  markdown: string;
};
export type EditorExampleMarkdownSnapshot = {
  version: 1;
  converter: { sourceHash: string; sources: string[] };
  entries: Record<string, EditorExampleMarkdownEntry>;
};

const copy = {
  ko: {
    label: '결과 예시',
    headings: [
      '직접 확인한 결과',
      '사용한 환경',
      '진행한 과정',
      '발견한 차이',
      '참고한 자료',
      '남은 질문',
    ],
    formatting: [
      '강조할 내용',
      '덧붙일 생각',
      '중요한 부분',
      '수정 전 표현',
      '함수 이름',
      'Boutlet 둘러보기',
    ],
    quote: '같은 과정을 시도해도 사용한 환경에 따라 결과가 달랐어요.',
    bullets: ['확인한 화면을 정리해요.', '차이가 나는 부분을 비교해요.'],
    ordered: ['사용한 환경을 기록해요.', '과정과 결과를 정리해요.'],
    checks: ['자료의 출처 확인', '다른 환경에서도 확인'],
    tableHeaders: ['확인 항목', '첫 번째 시도', '두 번째 시도'],
    tableRows: [
      ['안내 문구', '짧은 설명', '예시가 있는 설명'],
      ['이해하기 어려운 점', '요청 목적', '추가 확인 필요'],
    ],
    beforeDivider: '여기까지 직접 확인한 내용을 정리했어요.',
    afterDivider: '이어서 아직 확인하지 못한 점을 적어볼게요.',
    imageAlt: '관찰한 내용과 확인할 근거를 연결한 도식',
    imageCaption: '관찰한 내용에 관련 자료를 함께 연결해보세요.',
    galleryAlt: [
      '확인할 항목을 나란히 비교한 도식',
      '관찰과 자료의 연결을 보여주는 도식',
    ],
    galleryCaption: [
      '비교할 항목을 같은 기준으로 나눠요.',
      '각 결과를 뒷받침하는 자료를 연결해요.',
    ],
    videoCaption: '짧은 화면 기록으로 변화 과정을 보여줄 수 있어요.',
    linkTitle: 'Boutlet — 관심 있는 이야기에서 대화로',
    linkDescription: '이야기를 발견하고, 경험과 근거를 보태며 함께 알아보세요.',
    youtubeTitle: 'YouTube 동영상 임베드 예시',
  },
  en: {
    label: 'Result example',
    headings: [
      'What I found',
      'My setup',
      'Steps I tried',
      'Differences I noticed',
      'Sources I checked',
      'Open questions',
    ],
    formatting: [
      'An important point',
      'An extra thought',
      'A detail to note',
      'Earlier wording',
      'functionName',
      'Explore Boutlet',
    ],
    quote: 'The same steps gave different results in different setups.',
    bullets: [
      'Keep a record of the screens you checked.',
      'Compare the differences you noticed.',
    ],
    ordered: ['Describe your setup.', 'Explain your steps and results.'],
    checks: ['Check the sources', 'Try another setup'],
    tableHeaders: ['What I checked', 'First attempt', 'Second attempt'],
    tableRows: [
      ['On-screen guidance', 'A short description', 'An explanation with an example'],
      ['What was unclear', 'The purpose of the request', 'Needs another check'],
    ],
    beforeDivider: 'That covers what I checked directly.',
    afterDivider: 'Next are the questions I still need to look into.',
    imageAlt: 'A diagram linking an observation with supporting evidence',
    imageCaption: 'Connect what you observed with the material that supports it.',
    galleryAlt: [
      'A diagram comparing two sets of observations',
      'A diagram connecting observations and evidence',
    ],
    galleryCaption: [
      'Compare both attempts using the same criteria.',
      'Connect each result with its supporting material.',
    ],
    videoCaption: 'A short recording can show how something changes over time.',
    linkTitle: 'Boutlet — Discover stories. Start a conversation.',
    linkDescription:
      'Find stories you care about and add your experience and perspective.',
    youtubeTitle: 'YouTube embed example',
  },
  ja: {
    label: '表示例',
    headings: [
      '実際に確認した結果',
      '使用した環境',
      '試した手順',
      '気づいた違い',
      '参考にした資料',
      'まだ分からないこと',
    ],
    formatting: [
      '強調したい内容',
      '補足したい考え',
      '注目したい点',
      '修正前の表現',
      '関数名',
      'Boutletを見てみる',
    ],
    quote: '同じ手順でも、使用する環境によって結果が異なりました。',
    bullets: ['確認した画面を整理します。', '違いのある部分を比べます。'],
    ordered: ['使用した環境を記録します。', '手順と結果をまとめます。'],
    checks: ['資料の出典を確認する', '別の環境でも確かめる'],
    tableHeaders: ['確認した項目', '1回目', '2回目'],
    tableRows: [
      ['画面の説明', '短い説明', '例を添えた説明'],
      ['分かりにくかった点', 'リクエストの目的', '追加の確認が必要'],
    ],
    beforeDivider: 'ここまでが、実際に確認できた内容です。',
    afterDivider: '続いて、まだ確認できていない点をまとめます。',
    imageAlt: '観察した内容と根拠となる資料をつなぐ図',
    imageCaption: '観察した内容に、根拠となる資料を添えてみましょう。',
    galleryAlt: [
      '確認した内容を並べて比較する図',
      '観察した内容と資料のつながりを示す図',
    ],
    galleryCaption: [
      '同じ基準で比較する項目を整理します。',
      'それぞれの結果に根拠となる資料を添えます。',
    ],
    videoCaption: '短い画面録画で、変化の様子を伝えられます。',
    linkTitle: 'Boutlet — 気になる話題から、会話が広がる。',
    linkDescription: '気になる話題を見つけて、経験や視点を共有しましょう。',
    youtubeTitle: 'YouTubeの埋め込み表示例',
  },
} as const;

const text = (value: string): InlineNode[] => [{ type: 'text', text: value }];

function imageFile(id: string, filename: string): RenderFile {
  const url = `/docs/editor/${filename}`;
  return {
    id,
    mimeType: 'image/svg+xml',
    publicUrl: url,
    width: 1280,
    height: 720,
    renderCache: {
      version: 1,
      original: { url, mimeType: 'image/svg+xml', width: 1280, height: 720 },
    },
  };
}

export function isEditorExampleId(value: string): value is EditorExampleId {
  return (EDITOR_EXAMPLE_IDS as readonly string[]).includes(value);
}

/** The generator reads the same fixtures used by the real post renderer. */
export function getEditorExampleFixture(
  locale: string,
  exampleId: string,
): EditorExampleFixture {
  if (!(EDITOR_EXAMPLE_LOCALES as readonly string[]).includes(locale)) {
    throw new Error(`Unsupported editor example locale: ${locale}`);
  }
  if (!isEditorExampleId(exampleId)) {
    throw new Error(`Unknown editor example: ${exampleId}`);
  }
  const localized = copy[locale as EditorExampleLocale];
  const prefix = `docs-${locale}-${exampleId}`;
  const id = (suffix: string) => `${prefix}-${suffix}`;
  const assets: PostRenderAssets = {};
  const files: NonNullable<PostRenderAssets['filesById']> = {};
  if (exampleId === 'paywall' || exampleId === 'paywall-no-thumbnail') {
    const paywallPreview = buildPaywallReaderExample({
      language: locale as EditorExampleLocale,
      withThumbnail: exampleId === 'paywall',
    });
    if (paywallPreview.thumbnailUrl) {
      const fileId = id('thumbnail');
      assets.filesById = {
        [fileId]: imageFile(
          fileId,
          paywallPreview.thumbnailUrl.slice('/docs/editor/'.length),
        ),
      };
    }
    return {
      id: exampleId,
      label: localized.label,
      document: {
        version: 1,
        blocks: [
          {
            id: id('sandbox'),
            type: 'paragraph',
            content: text(paywallPreview.sandboxNotice),
          },
          { id: id('paywall'), type: 'paywall', key: paywallPreview.key },
        ],
      },
      assets,
      paywallPreview,
    };
  }
  let blocks: PostBlock[];

  switch (exampleId) {
    case 'headings':
      blocks = localized.headings.map((heading, index) => ({
        id: id(`h${index + 1}`),
        type: 'heading' as const,
        level: (index + 1) as 1 | 2 | 3 | 4 | 5 | 6,
        // Explicit anchors keep different examples from sharing a heading target.
        anchorId: id(`heading-${index + 1}`),
        content: text(heading),
      }));
      break;
    case 'formatting': {
      const content: InlineNode[] = [];
      const marks = [
        { bold: true },
        { italic: true },
        { underline: true },
        { strike: true },
        { code: true },
      ] as const;
      localized.formatting.slice(0, 5).forEach((value, index) => {
        if (content.length) content.push({ type: 'text', text: ' · ' });
        content.push({ type: 'text', text: value, marks: marks[index] });
      });
      content.push(
        { type: 'br' },
        {
          type: 'link',
          href: 'https://www.boutlet.io/',
          children: text(localized.formatting[5]),
        },
      );
      blocks = [{ id: id('paragraph'), type: 'paragraph', content }];
      break;
    }
    case 'quote':
      blocks = [{ id: id('quote'), type: 'quote', content: text(localized.quote) }];
      break;
    case 'lists':
      blocks = [
        {
          id: id('bullet'),
          type: 'list',
          kind: 'bullet',
          items: localized.bullets.map((value, index) => ({
            id: id(`bullet-${index}`),
            content: text(value),
          })),
        },
        {
          id: id('ordered'),
          type: 'list',
          kind: 'ordered',
          start: 1,
          items: localized.ordered.map((value, index) => ({
            id: id(`ordered-${index}`),
            content: text(value),
          })),
        },
        {
          id: id('check'),
          type: 'list',
          kind: 'check',
          items: localized.checks.map((value, index) => ({
            id: id(`check-${index}`),
            checked: index === 0,
            content: text(value),
          })),
        },
      ];
      break;
    case 'code':
      blocks = [
        {
          id: id('typescript'),
          type: 'code',
          language: 'typescript',
          code: 'type Observation = { setup: string; result: string };\n\nconst observation: Observation = {\n  setup: "mobile",\n  result: "checked",\n};',
        },
        {
          id: id('javascript'),
          type: 'code',
          language: 'javascript',
          code: 'const observations = ["first attempt", "second attempt"];\n\nobservations.forEach((item) => console.log(item));',
        },
      ];
      break;
    case 'table':
      blocks = [
        {
          id: id('table'),
          type: 'table',
          // The current compose serializer represents the first row as ordinary
          // cells, not TableBlock.headers. Keep the guide authorable in compose.
          rows: [localized.tableHeaders, ...localized.tableRows].map((row) => ({
            cells: row.map((value) => ({ content: text(value) })),
          })),
        },
      ];
      break;
    case 'divider':
      blocks = [
        {
          id: id('before'),
          type: 'paragraph',
          content: text(localized.beforeDivider),
        },
        { id: id('divider'), type: 'divider' },
        {
          id: id('after'),
          type: 'paragraph',
          content: text(localized.afterDivider),
        },
      ];
      break;
    case 'image': {
      const fileId = id('file');
      files[fileId] = imageFile(fileId, 'observation.svg');
      blocks = [
        {
          id: id('image'),
          type: 'image',
          fileId,
          alt: localized.imageAlt,
          caption: text(localized.imageCaption),
          align: 'center',
        },
      ];
      break;
    }
    case 'gallery': {
      const items = ['comparison.svg', 'observation.svg'].map((filename, index) => {
        const fileId = id(`file-${index}`);
        files[fileId] = imageFile(fileId, filename);
        return {
          id: id(`item-${index}`),
          fileId,
          alt: localized.galleryAlt[index],
          caption: text(localized.galleryCaption[index]),
        };
      });
      blocks = [{ id: id('gallery'), type: 'imageCarousel', align: 'center', items }];
      break;
    }
    case 'video': {
      const fileId = id('file');
      const url = '/docs/editor/demo.mp4';
      files[fileId] = {
        id: fileId,
        mimeType: 'video/mp4',
        publicUrl: url,
        width: 480,
        height: 270,
        renderCache: {
          version: 1,
          original: { url, mimeType: 'video/mp4', width: 480, height: 270 },
          preview: {
            url: '/docs/editor/comparison.svg',
            width: 1280,
            height: 720,
          },
        },
      };
      blocks = [
        {
          id: id('video'),
          type: 'video',
          fileId,
          caption: text(localized.videoCaption),
          autoplay: false,
          muted: true,
          controls: true,
          showPreview: true,
        },
      ];
      break;
    }
    case 'link':
      blocks = [
        {
          id: id('preview'),
          type: 'linkPreview',
          url: 'https://www.boutlet.io/',
          status: 'success',
          title: localized.linkTitle,
          description: localized.linkDescription,
          siteName: 'Boutlet',
          image: {
            url: '/docs/editor/observation.svg',
            width: 1280,
            height: 720,
            alt: localized.imageAlt,
          },
        },
      ];
      break;
    case 'youtube':
      blocks = [
        {
          id: id('embed'),
          type: 'embed',
          provider: 'youtube',
          videoId: 'jNQXAC9IVRw',
          url: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
          title: localized.youtubeTitle,
        },
      ];
      break;
  }
  if (Object.keys(files).length) assets.filesById = files;
  return {
    id: exampleId,
    label: localized.label,
    document: { version: 1, blocks },
    assets,
  };
}

export function editorExampleFixtureHash(fixture: EditorExampleFixture): string {
  return createHash('sha256').update(JSON.stringify(fixture)).digest('hex');
}

export function assertEditorExampleMarkdownEntry(
  fixture: EditorExampleFixture,
  entry: EditorExampleMarkdownEntry | undefined,
): asserts entry is EditorExampleMarkdownEntry {
  if (!entry || entry.fixtureHash !== editorExampleFixtureHash(fixture)) {
    throw new Error(
      `Editor example Markdown is stale or missing (${fixture.id}). Run yarn docs:examples:generate with the matching Server checkout.`,
    );
  }
}

/** Runtime only reads committed canonical output; no Server checkout is required. */
export function getEditorExample(locale: string, exampleId: string): EditorExample {
  const fixture = getEditorExampleFixture(locale, exampleId);
  const snapshot = generatedMarkdown as EditorExampleMarkdownSnapshot;
  const entry =
    snapshot.version === 1 ? snapshot.entries[`${locale}/${exampleId}`] : undefined;
  assertEditorExampleMarkdownEntry(fixture, entry);
  return { ...fixture, markdown: entry.markdown };
}
