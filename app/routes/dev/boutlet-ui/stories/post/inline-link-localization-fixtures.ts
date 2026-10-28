import type { InlineNode, PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { postInlineSourceHash } from '~/common/utils/post-localization';
import type { PostDocumentI18nByBlockId } from '~/components/domain/post/renderer/types/post-renderer.types';

function nodes(locale: 'ko' | 'en' | 'ja'): InlineNode[] {
  const copy = {
    ko: {
      before: '안내를 읽어 보세요: ',
      label: '자세한 설명',
      after: '에서 확인하세요. ',
    },
    en: {
      before: 'Read the guide: ',
      label: 'Detailed explanation',
      after: ' has more. ',
    },
    ja: {
      before: 'ガイドをご覧ください: ',
      label: '詳しい説明',
      after: 'をご確認ください。 ',
    },
  }[locale];
  return [
    { type: 'text', text: copy.before },
    {
      type: 'link',
      href: 'https://example.com/read?source=post#guide',
      title: 'Original destination',
      children: [
        {
          type: 'text',
          text: copy.label,
          marks: { bold: true, underline: true },
          style: { backgroundColor: 'yellow' },
        },
        { type: 'text', text: ' readPost()', marks: { code: true } },
      ],
    },
    { type: 'text', text: copy.after },
    { type: 'mention', handle: 'boutlet', userId: 'workshop-user' },
    { type: 'br' },
    {
      type: 'link',
      href: 'https://example.com/original',
      children: [{ type: 'text', text: 'https://example.com/original' }],
    },
  ];
}

const source = nodes('ko');

export const inlineLinkDocument: PostDocumentV1 = {
  version: 1,
  blocks: [{ id: 'translated-links', type: 'paragraph', content: source }],
};

export const inlineLinkTranslations: PostDocumentI18nByBlockId = {
  'translated-links': {
    '$inline:content': Object.fromEntries(
      (['en', 'ja'] as const).map((locale) => [
        locale,
        { version: 1, sourceHash: postInlineSourceHash(source), nodes: nodes(locale) },
      ]),
    ),
  },
};
