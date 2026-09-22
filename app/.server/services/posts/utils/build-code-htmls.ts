// ~/.server/services/posts/utils/build-code-htmls.ts
import type {
  CodeBlock,
  PostBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import { highlightCode } from '~/lib/shiki/code-highlight';
import { createCodeHighlightCache } from '~/lib/shiki/code-highlight-cache';

export { normalizeCodeLanguage } from '~/lib/shiki/code-highlight-config';

const highlightCodeCached = createCodeHighlightCache({ highlight: highlightCode });

export type CodeHtmlsById = Record<string, string>;
export type CodeHtmlsByPostId = Record<string, CodeHtmlsById>;

type PostWithDocumentLike = {
  id: string;
  document?: {
    structure?: unknown;
  } | null;
};

export function isCodeBlock(block: PostBlock): block is CodeBlock {
  return block.type === 'code';
}

export function parsePostDocumentStructure(value: unknown): PostDocumentV1 | null {
  if (!value || typeof value !== 'object') return null;

  const doc = value as Partial<PostDocumentV1>;

  if (doc.version !== 1) return null;
  if (!Array.isArray(doc.blocks)) return null;

  return doc as PostDocumentV1;
}

// The optional theme argument remains compatible with existing callers; HTML contains both themes.
export async function buildCodeHtmlsById(
  document?: PostDocumentV1 | null,
  _theme: 'light' | 'dark' = 'dark',
): Promise<CodeHtmlsById> {
  if (!document?.blocks?.length) {
    return {};
  }

  const codeBlocks = document.blocks.filter(isCodeBlock);
  if (codeBlocks.length === 0) {
    return {};
  }

  const entries = await Promise.all(
    codeBlocks.map(async (block) => {
      try {
        const html = await highlightCodeCached(block.code || '', block.language);

        return [block.id, html] as const;
      } catch (error) {
        console.error(`Failed to build code html for block ${block.id}:`, error);
        return [block.id, ''] as const;
      }
    }),
  );

  return Object.fromEntries(entries.filter(([, html]) => !!html));
}

export async function buildCodeHtmlsByPostId(
  posts: PostWithDocumentLike[],
  theme: 'light' | 'dark' = 'dark',
): Promise<CodeHtmlsByPostId> {
  if (!posts.length) {
    return {};
  }

  const entries = await Promise.all(
    posts.map(async (post) => {
      const document = parsePostDocumentStructure(post.document?.structure);
      const codeHtmlsById = await buildCodeHtmlsById(document, theme);
      return [post.id, codeHtmlsById] as const;
    }),
  );

  return Object.fromEntries(entries);
}

export async function buildMergedCodeHtmlsByDocuments(
  documents: Array<PostDocumentV1 | null | undefined>,
  theme: 'light' | 'dark' = 'dark',
): Promise<Record<string, string>> {
  const validDocuments = documents.filter(
    (document): document is PostDocumentV1 => !!document,
  );

  if (validDocuments.length === 0) {
    return {};
  }

  const results = await Promise.all(
    validDocuments.map((document) => buildCodeHtmlsById(document, theme)),
  );

  return Object.assign({}, ...results);
}
