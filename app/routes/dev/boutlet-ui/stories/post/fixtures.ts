import type {
  CodeBlock,
  EmbedBlock,
  HeadingBlock,
  HtmlBlock,
  ImageBlock,
  InlineNode,
  LinkPreviewBlock,
  ListBlock,
  ParagraphBlock,
  PostDocumentV1,
  QuoteBlock,
  TableBlock,
  VideoBlock,
} from '~/common/types/post-blocks-v1.types';
import type { RenderFilesById } from '~/components/domain/post/renderer/types/post-renderer.types';

export const IMAGE_URL = '/__bui/fixtures/post-landscape.svg';
export const VIDEO_URL = '/__bui/fixtures/post-motion.mp4';

export function text(value: string): InlineNode[] {
  return [{ type: 'text', text: value }];
}

export const inlineNodes: InlineNode[] = [
  { type: 'text', text: '함께 읽는 이야기. ' },
  { type: 'text', text: '중요한 문장', marks: { bold: true } },
  { type: 'text', text: ', ' },
  { type: 'text', text: '생각을 덧붙이는 말', marks: { italic: true } },
  { type: 'br' },
  { type: 'text', text: '밑줄', marks: { underline: true } },
  { type: 'text', text: ' · ' },
  { type: 'text', text: '취소선', marks: { strike: true } },
  { type: 'text', text: ' · ' },
  { type: 'text', text: 'const post = await read();', marks: { code: true } },
  { type: 'br' },
  { type: 'text', text: '관련 내용은 ' },
  { type: 'link', href: '/__bui/post/document', children: text('문서 예시') },
  { type: 'text', text: '에서 볼 수 있어요. ' },
  { type: 'mention', userId: 'workshop-user', handle: 'boutlet', label: 'Boutlet' },
];

export const heading: HeadingBlock = {
  id: 'post-heading',
  type: 'heading',
  level: 2,
  content: text('작은 기록이 모여 더 넓은 관점으로'),
};

export const paragraph: ParagraphBlock = {
  id: 'post-paragraph',
  type: 'paragraph',
  content: text(
    '좋은 이야기는 관찰에서 시작됩니다. 오늘 발견한 변화와 그 이유를 천천히 기록해 보세요. 긴 문장도 읽기 편한 간격으로 이어지고, 화면이 좁아지면 자연스럽게 줄이 바뀝니다.\n다음 문단으로 넘어가기 전 잠시 생각을 정리합니다.',
  ),
};

export const quote: QuoteBlock = {
  id: 'post-quote',
  type: 'quote',
  content: text('기록은 어제의 생각과 오늘의 생각을 연결해 줍니다.'),
  cite: 'Boutlet 워크숍',
};

export const list: ListBlock = {
  id: 'post-list',
  type: 'list',
  kind: 'bullet',
  start: 3,
  items: [
    {
      id: 'list-observe',
      content: text('관찰한 사실을 기록하기'),
      children: [
        { id: 'list-source', content: text('출처와 날짜를 함께 남기기') },
        { id: 'list-context', content: text('변화가 일어난 배경 살펴보기') },
      ],
    },
    {
      id: 'list-compare',
      content: text(
        '다른 관점과 비교한 뒤 근거가 충분한지 확인하기. 긴 목록 항목은 표식 아래가 아니라 본문 시작 위치에 맞춰 이어집니다.',
      ),
    },
    { id: 'list-share', content: text('나만의 생각을 덧붙여 공유하기') },
  ],
};

export const checklist: ListBlock = {
  ...list,
  id: 'post-checklist',
  kind: 'check',
  items: [
    { id: 'check-done', checked: true, content: text('초안 작성 완료') },
    {
      id: 'check-review',
      checked: false,
      content: text('내용 검토하기'),
      children: [
        { id: 'check-source', checked: true, content: text('출처 확인 완료') },
        {
          id: 'check-mobile',
          checked: false,
          content: text('모바일에서 긴 문장과 중첩 목록의 줄바꿈 확인하기'),
        },
      ],
    },
    { id: 'check-publish', checked: false, content: text('최종 확인 후 게시하기') },
  ],
};

export const code: CodeBlock = {
  id: 'post-code',
  type: 'code',
  language: 'typescript',
  filename: 'post.ts',
  code: [
    'type Post = { title: string; published: boolean };',
    '',
    'function publish(post: Post): Post {',
    '  return { ...post, published: true };',
    '}',
    '',
    'const post = publish({',
    '  title: "작은 기록이 만드는 변화",',
    '  published: false,',
    '});',
    '',
    'console.log(post);',
  ].join('\n'),
};

export const table: TableBlock = {
  id: 'post-table',
  type: 'table',
  columnWidths: [180, 240, 240],
  headers: ['항목', '확인할 내용', '진행 상태'].map((value) => ({
    content: text(value),
  })),
  rows: Array.from({ length: 8 }, (_, index) => ({
    cells: [
      { content: text(`기록 ${index + 1}`) },
      {
        content: text(
          index % 2
            ? '긴 내용이 들어가도 행과 열의 구조를 유지합니다.'
            : '본문과 미디어를 함께 확인합니다.',
        ),
      },
      { content: text(index % 2 ? '검토 중' : '확인 완료') },
    ],
  })),
  caption: text('한 주 동안 정리한 기록'),
};

export const image: ImageBlock = {
  id: 'post-image',
  type: 'image',
  fileId: 'workshop-image',
  align: 'stretch',
  alt: '푸른 산과 노란 해를 단순한 도형으로 표현한 풍경',
  caption: text('새로운 관점을 발견하는 시간'),
};

export const video: VideoBlock = {
  id: 'post-video',
  type: 'video',
  fileId: 'workshop-video',
  controls: true,
  autoplay: false,
  muted: true,
  loop: true,
  caption: text('워크숍을 위해 로컬에서 생성한 짧은 영상'),
};

export const filesById: RenderFilesById = {
  'workshop-image': {
    id: 'workshop-image',
    mimeType: 'image/svg+xml',
    publicUrl: IMAGE_URL,
    renderCache: { original: { url: IMAGE_URL, width: 960, height: 540 } },
  },
  'workshop-video': {
    id: 'workshop-video',
    mimeType: 'video/mp4',
    publicUrl: VIDEO_URL,
    renderCache: {
      original: { url: VIDEO_URL, width: 480, height: 270 },
      preview: { url: IMAGE_URL, width: 960, height: 540 },
    },
  },
};

export const linkPreview: LinkPreviewBlock = {
  id: 'post-link-preview',
  type: 'linkPreview',
  url: '/__bui/post/document',
  title: '기록을 하나의 이야기로 연결하기',
  description: '제목, 본문, 목록과 미디어를 조합한 문서 예시를 살펴보세요.',
  siteName: 'Boutlet 워크숍',
  faviconUrl: '/boutlet.png',
  image: { url: IMAGE_URL, width: 960, height: 540, alt: '워크숍 풍경' },
  status: 'success',
};

export const embed: EmbedBlock = {
  id: 'post-embed',
  type: 'embed',
  provider: 'custom',
  title: '삽입 콘텐츠 예시',
  html: '<section><h3>삽입된 콘텐츠</h3><p>외부 요청 없이 로컬 HTML로 표시하는 예시입니다.</p><a href="/__bui/post/document">문서 예시 보기</a></section>',
};

export const html: HtmlBlock = {
  id: 'post-html',
  type: 'html',
  html: '<h3>서식 있는 HTML</h3><p><strong>굵은 글씨</strong>와 <em>기울임</em>, <code>인라인 코드</code>를 포함합니다.</p><ul><li>첫 번째 항목</li><li>두 번째 항목</li></ul>',
};

export const document: PostDocumentV1 = {
  version: 1,
  blocks: [
    heading,
    paragraph,
    image,
    quote,
    checklist,
    { type: 'divider', id: 'post-divider' },
    list,
    code,
    table,
    linkPreview,
    video,
    embed,
    html,
  ],
};

export const shortDocument: PostDocumentV1 = {
  version: 1,
  blocks: [
    {
      ...paragraph,
      id: 'short-paragraph',
      content: text('짧은 문서는 펼치기 버튼 없이 전체 내용을 표시합니다.'),
    },
  ],
};

export const longTextDocument: PostDocumentV1 = {
  version: 1,
  blocks: [
    {
      ...paragraph,
      id: 'long-paragraph',
      content: text(
        Array.from(
          { length: 16 },
          () =>
            '긴 첫 문단에서도 설정한 높이 안에 미리보기를 표시하고, 펼치면 모든 내용을 읽을 수 있습니다.',
        ).join(' '),
      ),
    },
    image,
    quote,
  ],
};

export const tableDocument: PostDocumentV1 = { version: 1, blocks: [table] };
export const codeDocument: PostDocumentV1 = { version: 1, blocks: [code] };
export const checklistDocument: PostDocumentV1 = {
  version: 1,
  blocks: [
    {
      ...checklist,
      id: 'long-checklist',
      items: Array.from({ length: 16 }, (_, index) => ({
        id: `long-check-${index}`,
        checked: index % 3 === 0,
        content: text(
          `${index + 1}. 문서를 읽으며 확인할 항목입니다. 중첩 항목을 포함한 체크리스트도 펼친 뒤 모두 읽을 수 있어야 합니다.`,
        ),
        children: index === 2 ? checklist.items : undefined,
      })),
    },
  ],
};
