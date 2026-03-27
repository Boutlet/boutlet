// ~/.server/services/posts/utils/build-code-htmls.ts
import type {
  CodeBlock,
  PostBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import { type BundledLanguage, codeToHtml } from '~/lib/shiki/shiki.bundle';

export type CodeHtmlsById = Record<string, string>;
export type CodeHtmlsByPostId = Record<string, CodeHtmlsById>;

type PostWithDocumentLike = {
  id: string;
  document?: {
    structure?: unknown;
  } | null;
};

const SUPPORTED_LANGUAGES = new Set<BundledLanguage>([
  'typescript',
  'ts',
  'cts',
  'mts',
  'javascript',
  'js',
  'cjs',
  'mjs',
  'tsx',
  'jsx',
  'json',
  'shellscript',
  'bash',
  'sh',
  'shell',
  'zsh',
  'css',
  'html',
]);

export function normalizeCodeLanguage(language?: string): BundledLanguage {
  const lang = language?.trim().toLowerCase();

  if (!lang) return 'typescript';

  if (lang === 'ts') return 'typescript';
  if (lang === 'js') return 'javascript';

  if (lang === 'sh' || lang === 'shell' || lang === 'shellscript') {
    return 'bash';
  }

  if (SUPPORTED_LANGUAGES.has(lang as BundledLanguage)) {
    return lang as BundledLanguage;
  }

  return 'typescript';
}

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

export async function buildCodeHtmlsById(
  document?: PostDocumentV1 | null,
  theme: 'light' | 'dark' = 'dark',
): Promise<CodeHtmlsById> {
  if (!document?.blocks?.length) {
    return {};
  }

  const codeBlocks = document.blocks.filter(isCodeBlock);
  if (codeBlocks.length === 0) {
    return {};
  }

  const shikiTheme = theme === 'dark' ? 'tokyo-night' : 'one-light';

  const entries = await Promise.all(
    codeBlocks.map(async (block) => {
      try {
        const html = await codeToHtml(block.code || '', {
          lang: normalizeCodeLanguage(block.language),
          theme: shikiTheme,
        });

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
