import {
  type BlockNoteEditor,
  BlockNoteSchema,
  createCodeBlockSpec,
  createHeadingBlockSpec,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
  type PartialBlock,
} from '@boutlet/blocknote-core';

import { uiText } from '~/lib/i18n';
import { CODE_LANGUAGE_ALIASES } from '~/lib/shiki/code-highlight-config';

import { CryptoTickerSpec } from '../blocks/crypto-ticker';
import { GoogleWorkspaceEmbedSpec } from '../blocks/google-workspace-embed';
import { EditorImageSpec } from '../blocks/image';
import { ImageCarouselSpec } from '../blocks/image-carousel';
import { InstagramEmbedSpec } from '../blocks/instagram-embed';
import { LinkPreviewSpec } from '../blocks/link-preview';
import { MentionSpec } from '../blocks/mention';
import { NotionEmbedSpec } from '../blocks/notion-embed';
import { PaidServiceSpec } from '../blocks/paid-service';
import { PaywallSpec } from '../blocks/paywall';
import { ThreadsEmbedSpec } from '../blocks/threads-embed';
import { XEmbedSpec } from '../blocks/x-embed';
import { YouTubeEmbedSpec } from '../blocks/youtube-embed';

export function createPostEditorSchema(
  language = 'en',
  usage: 'post' | 'service-introduction' = 'post',
) {
  return BlockNoteSchema.create({
    blockSpecs: {
      paragraph: defaultBlockSpecs.paragraph,
      heading: createHeadingBlockSpec({
        levels: [1, 2, 3, 4, 5, 6],
        allowToggleHeadings: false,
      }),
      quote: defaultBlockSpecs.quote,
      bulletListItem: defaultBlockSpecs.bulletListItem,
      numberedListItem: defaultBlockSpecs.numberedListItem,
      checkListItem: defaultBlockSpecs.checkListItem,
      divider: defaultBlockSpecs.divider,
      table: defaultBlockSpecs.table,
      image: EditorImageSpec,
      imageCarousel: ImageCarouselSpec(),
      video: defaultBlockSpecs.video,
      codeBlock: createCodeBlockSpec({
        defaultLanguage: 'text',
        indentLineWithTab: true,
        supportedLanguages: {
          text: { name: uiText('editor.plainText_87c55', {}, language) },
          ...Object.fromEntries(
            [...new Set(Object.values(CODE_LANGUAGE_ALIASES))].map((language) => [
              language,
              {
                name: language,
                aliases: Object.keys(CODE_LANGUAGE_ALIASES).filter(
                  (alias) =>
                    CODE_LANGUAGE_ALIASES[alias] === language && alias !== language,
                ),
              },
            ]),
          ),
        },
        createHighlighter: async () => {
          const { getSingletonHighlighter } = await import('~/lib/shiki/shiki.bundle');
          const highlighter = await getSingletonHighlighter({
            themes: ['one-light', 'tokyo-night'],
            langs: [],
          });
          return {
            ...highlighter,
            codeToTokens: (code, options) =>
              highlighter.codeToTokens(code, {
                ...options,
                themes: { light: 'one-light', dark: 'tokyo-night' },
                defaultColor: false,
              }),
          };
        },
      }),
      linkPreview: LinkPreviewSpec(),
      youtubeEmbed: YouTubeEmbedSpec(),
      xEmbed: XEmbedSpec(),
      threadsEmbed: ThreadsEmbedSpec(),
      instagramEmbed: InstagramEmbedSpec(),
      googleWorkspaceEmbed: GoogleWorkspaceEmbedSpec(),
      notionEmbed: NotionEmbedSpec(),
      ...(usage === 'post' && {
        cryptoTicker: CryptoTickerSpec(),
        paidService: PaidServiceSpec(),
        paywall: PaywallSpec(),
      }),
    },
    inlineContentSpecs: { ...defaultInlineContentSpecs, mention: MentionSpec },
  });
}

export type PostEditorSchema = ReturnType<typeof createPostEditorSchema>;
export type PostEditorInstance = BlockNoteEditor<
  PostEditorSchema['blockSchema'],
  PostEditorSchema['inlineContentSchema'],
  PostEditorSchema['styleSchema']
>;
export type PartialPostEditorBlock = PartialBlock<
  PostEditorSchema['blockSchema'],
  PostEditorSchema['inlineContentSchema'],
  PostEditorSchema['styleSchema']
>;
