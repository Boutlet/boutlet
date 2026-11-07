import type { Heading, Root, RootContent } from 'mdast';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown';
import remarkCjkFriendly from 'remark-cjk-friendly';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { z } from 'zod';

import { DOCS_LOCALES, type DocsLocale, isDocsLocale } from '~/lib/docs/locales';
import { docsPath } from '~/lib/docs/paths';
import type {
  CompiledDoc,
  DocContentSegment,
  DocSearchResult,
  DocSummary,
  DocTocEntry,
} from '~/lib/docs/types';

import { getEditorExample } from './editor-examples';

const metadataSchema = z.object({
  id: z.string().min(1),
  locale: z.string().min(1),
  section: z.string().min(1).default('start'),
  order: z.number().finite().default(0),
  status: z.enum(['preview', 'experimental']).optional(),
  title: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  updatedAt: z.string().datetime({ offset: false }),
  publishedAt: z.string().datetime({ offset: false }).optional(),
  aliases: z.array(z.string().min(1)).default([]),
  keywords: z.array(z.string().min(1)).default([]),
});

type TextNode = { type: string; value?: string; alt?: string; children?: TextNode[] };
type SearchSection = { id: string | null; title: string | null; text: string };

/** Search data stays with the server-only compiled corpus, never in loader summaries. */
export interface IndexedDoc {
  document: CompiledDoc;
  sections: SearchSection[];
}

function plainText(node: TextNode): string {
  if (node.type === 'html' || node.type === 'definition') return '';
  if (node.type === 'image') return node.alt ?? '';
  if (node.value !== undefined) return node.value;
  return (
    node.children
      ?.map(plainText)
      .join(node.type === 'paragraph' || node.type === 'heading' ? '' : ' ') ?? ''
  );
}

function cleanText(value: string) {
  return value.replace(/\s+/gu, ' ').trim();
}

function createHeadingId() {
  const counts = new Map<string, number>();
  const used = new Set<string>();
  return (title: string) => {
    const base =
      title
        .normalize('NFKC')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
        .trim()
        .replace(/[\s_]+/gu, '-') || 'section';
    let count = counts.get(base) ?? 0;
    let id = count ? `${base}-${count}` : base;
    while (used.has(id)) id = `${base}-${++count}`;
    counts.set(base, count + 1);
    used.add(id);
    return id;
  };
}

function assignHeadingIds(tree: Root) {
  const nextId = createHeadingId();
  for (const node of tree.children) {
    if (node.type !== 'heading') continue;
    const id = nextId(cleanText(plainText(node)));
    node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id } };
  }
}

function remarkDocumentHeadingIds() {
  return assignHeadingIds;
}

const POST_EXAMPLE_MARKER = /^<!--\s*post-example:\s*([a-z][a-z0-9-]*)\s*-->\s*$/u;

/** A repository-authored marker, never arbitrary HTML or executable MDX. */
function remarkPostExamples() {
  return (tree: Root) => {
    tree.children = tree.children.map((node) => {
      const id = node.type === 'html' && node.value.match(POST_EXAMPLE_MARKER)?.[1];
      return id
        ? {
            type: 'paragraph' as const,
            children: [],
            data: {
              hName: 'div',
              hProperties: { 'data-docs-post-example': id },
            },
          }
        : node;
    });
  };
}

function collectPostExamples(tree: Root, locale: DocsLocale) {
  const examples = new Map<string, ReturnType<typeof getEditorExample>>();
  for (const node of tree.children) {
    if (node.type !== 'html') continue;
    const id = node.value.match(POST_EXAMPLE_MARKER)?.[1];
    if (!id) {
      if (/^<!--\s*post-example:/u.test(node.value))
        throw new Error('Invalid post example marker');
      continue;
    }
    if (examples.has(id)) throw new Error(`Duplicate post example: ${id}`);
    examples.set(id, getEditorExample(locale, id));
  }
  return examples;
}

function expandPostExampleMarkdown(
  body: string,
  tree: Root,
  examples: ReturnType<typeof collectPostExamples>,
) {
  let expanded = body;
  for (const node of [...tree.children].reverse()) {
    if (node.type !== 'html') continue;
    const id = node.value.match(POST_EXAMPLE_MARKER)?.[1];
    const example = id && examples.get(id);
    if (!example) continue;
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined)
      throw new Error('Post example marker has no source position');
    expanded =
      expanded.slice(0, start) +
      `**${example.label}**\n\n${example.markdown}` +
      expanded.slice(end);
  }
  return expanded;
}

function buildDocContent(
  html: string,
  examples: ReturnType<typeof collectPostExamples>,
): DocContentSegment[] | undefined {
  if (examples.size === 0) return undefined;
  const content: DocContentSegment[] = [];
  let start = 0;
  for (const match of html.matchAll(
    /<div data-docs-post-example="([a-z][a-z0-9-]*)"><\/div>/gu,
  )) {
    if (match.index > start)
      content.push({ kind: 'html', html: html.slice(start, match.index) });
    const example = examples.get(match[1]);
    if (!example) throw new Error(`Unresolved post example: ${match[1]}`);
    const { markdown: _markdown, ...preview } = example;
    content.push({ kind: 'post-example', example: preview });
    start = match.index + match[0].length;
  }
  if (content.filter((part) => part.kind === 'post-example').length !== examples.size)
    throw new Error('Post example placeholders did not render');
  if (start < html.length) content.push({ kind: 'html', html: html.slice(start) });
  return content;
}

function headingId(node: Heading) {
  return String(node.data?.hProperties?.id ?? '');
}

function splitSections(nodes: RootContent[]): SearchSection[] {
  const sections: SearchSection[] = [];
  let current: SearchSection = { id: null, title: null, text: '' };
  for (const node of nodes) {
    if (node.type === 'heading' && node.depth > 1) {
      if (current.text || current.title) sections.push(current);
      current = { id: headingId(node), title: cleanText(plainText(node)), text: '' };
    } else if (node.type !== 'heading') {
      current.text += ` ${plainText(node)}`;
    }
  }
  if (current.text || current.title) sections.push(current);
  return sections.map((section) => ({ ...section, text: cleanText(section.text) }));
}

function resolveMarkdownLink(url: string, locale: DocsLocale, slug: string) {
  if (url.startsWith('#')) return url;
  const match = url.match(/^([^?#]*\.md)([?#].*)?$/i);
  if (!match || /^[a-z][a-z\d+.-]*:/i.test(url) || url.startsWith('/'))
    return defaultUrlTransform(url);
  const segments = slug.split('/').slice(0, -1);
  for (const segment of match[1].replace(/\.md$/i, '').split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      if (!segments.length) return '';
      segments.pop();
    } else segments.push(segment);
  }
  return segments.length
    ? `${docsPath(locale, segments.join('/'))}${match[2] ?? ''}`
    : '';
}

export function compileDoc(
  markdown: string,
  locale: DocsLocale,
  slug: string,
): IndexedDoc {
  if (
    !/^[a-z0-9]+(?:[/-][a-z0-9]+)*$/.test(slug) ||
    slug === 'search' ||
    slug === 'raw' ||
    slug.startsWith('raw/')
  ) {
    throw new Error(`Invalid or reserved document slug: ${slug}`);
  }
  const metadataMatch = markdown.match(/^\uFEFF?\s*<!--\s*docs:\s*([\s\S]*?)-->\s*/u);
  if (!metadataMatch) throw new Error(`Missing docs metadata: ${locale}/${slug}`);
  let metadata: z.infer<typeof metadataSchema>;
  try {
    metadata = metadataSchema.parse(JSON.parse(metadataMatch[1]));
  } catch (error) {
    throw new Error(`Invalid docs metadata: ${locale}/${slug}`, { cause: error });
  }
  if (metadata.locale !== locale)
    throw new Error(`Document locale does not match path: ${locale}/${slug}`);

  const body = markdown.slice(metadataMatch[0].length);
  const tree = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkCjkFriendly)
    .parse(body);
  assignHeadingIds(tree);
  const examples = collectPostExamples(tree, locale);
  const titles = tree.children.filter(
    (node): node is Heading => node.type === 'heading' && node.depth === 1,
  );
  if (titles.length !== 1)
    throw new Error(`Document needs exactly one H1: ${locale}/${slug}`);
  const firstParagraph = tree.children.find((node) => node.type === 'paragraph');
  const title = metadata.title ?? cleanText(plainText(titles[0]));
  if (!title) throw new Error(`Document needs a nonempty title: ${locale}/${slug}`);
  const description =
    metadata.description ??
    (firstParagraph ? cleanText(plainText(firstParagraph)) : title);
  const toc: DocTocEntry[] = tree.children
    .filter((node): node is Heading => node.type === 'heading' && node.depth > 1)
    .map((node) => ({
      id: headingId(node),
      title: cleanText(plainText(node)),
      depth: node.depth,
    }));

  const html = renderToStaticMarkup(
    <ReactMarkdown
      skipHtml
      remarkPlugins={[
        remarkGfm,
        remarkCjkFriendly,
        remarkDocumentHeadingIds,
        remarkPostExamples,
      ]}
      urlTransform={(url, key) =>
        key === 'href' ? resolveMarkdownLink(url, locale, slug) : defaultUrlTransform(url)
      }
      components={{
        // Keep external links explicit and safe while allowing document anchors.
        a({ href, children, title: linkTitle }) {
          return (
            <a
              href={href || undefined}
              title={linkTitle}
              rel={/^https?:\/\//i.test(href ?? '') ? 'noreferrer' : undefined}
            >
              {children as ReactNode}
            </a>
          );
        },
        img({ src, alt, title: imageTitle }) {
          return src ? (
            <img src={src} alt={alt ?? ''} title={imageTitle} loading="lazy" />
          ) : (
            <span>{alt}</span>
          );
        },
        table({ children }) {
          return (
            <div className="docs-table">
              <table>{children}</table>
            </div>
          );
        },
      }}
    >
      {body}
    </ReactMarkdown>,
  );

  const content = buildDocContent(html, examples);
  const exportedMarkdown = examples.size
    ? markdown.slice(0, metadataMatch[0].length) +
      expandPostExampleMarkdown(body, tree, examples)
    : markdown;

  return {
    document: {
      id: metadata.id,
      locale,
      slug,
      title,
      description,
      updatedAt: metadata.updatedAt,
      ...(metadata.publishedAt ? { publishedAt: metadata.publishedAt } : {}),
      section: metadata.section,
      order: metadata.order,
      ...(metadata.status ? { status: metadata.status } : {}),
      aliases: [...new Set([...metadata.aliases, ...metadata.keywords])],
      availableLanguages: [locale],
      html,
      // Ordinary pages keep their exact source; examples export canonical Post Markdown.
      markdown: exportedMarkdown,
      toc,
      ...(content ? { content } : {}),
    },
    sections: splitSections(tree.children),
  };
}

/** Shared by Vite's server module and content validation tests. */
export function compileDocsSources(sources: Record<string, string>): IndexedDoc[] {
  if (!Object.keys(sources).length) throw new Error('No document Markdown sources found');
  const documents = Object.entries(sources).map(([path, markdown]) => {
    const match = path.match(/(?:^|\/)content\/([^/]+)\/(.+)\.md$/);
    if (!match || !isDocsLocale(match[1]))
      throw new Error(`Unsupported document source: ${path}`);
    return compileDoc(markdown, match[1], match[2]);
  });
  const keys = new Set<string>();
  const canonicalSlugs = new Map<string, string>();
  const canonicalIds = new Map<string, string>();
  for (const { document } of documents) {
    const key = `${document.locale}/${document.id}`;
    if (keys.has(key)) throw new Error(`Duplicate document id: ${key}`);
    keys.add(key);
    const existingSlug = canonicalSlugs.get(document.id);
    if (existingSlug && existingSlug !== document.slug)
      throw new Error(`Translated document slugs must match: ${document.id}`);
    const existingId = canonicalIds.get(document.slug);
    if (existingId && existingId !== document.id)
      throw new Error(`Translated document ids must match: ${document.slug}`);
    canonicalSlugs.set(document.id, document.slug);
    canonicalIds.set(document.slug, document.id);
  }
  for (const { document } of documents) {
    document.availableLanguages = DOCS_LOCALES.filter(({ code }) =>
      keys.has(`${code}/${document.id}`),
    ).map(({ code }) => code);
  }
  return documents.sort(
    (a, b) =>
      a.document.order - b.document.order ||
      a.document.slug.localeCompare(b.document.slug),
  );
}

export function summarizeDoc(document: CompiledDoc): DocSummary {
  const {
    html: _html,
    markdown: _markdown,
    toc: _toc,
    content: _content,
    ...summary
  } = document;
  return summary;
}

export function normalizeDocsSearch(value: string) {
  return value.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();
}

function excerptFor(text: string, terms: string[]) {
  const normalized = normalizeDocsSearch(text);
  const matchPositions = terms
    .map((term) => normalized.indexOf(term))
    .filter((position) => position >= 0);
  const matchPosition = matchPositions.length ? Math.min(...matchPositions) : 0;
  const start = Math.max(0, matchPosition - 65);
  const excerpt = text.slice(start, start + 200).trim();
  return `${start ? '…' : ''}${excerpt}${start + 200 < text.length ? '…' : ''}`;
}

export function searchIndexedDocs(
  documents: IndexedDoc[],
  locale: DocsLocale,
  query: string,
): DocSearchResult[] {
  const normalizedQuery = normalizeDocsSearch(query.slice(0, 200));
  if (!normalizedQuery) return [];
  const terms = [...new Set(normalizedQuery.split(' '))];
  const results: DocSearchResult[] = [];
  for (const { document, sections } of documents) {
    if (document.locale !== locale) continue;
    const title = normalizeDocsSearch(document.title);
    const aliases = normalizeDocsSearch(document.aliases.join(' '));
    const corpus = normalizeDocsSearch(
      [
        title,
        aliases,
        document.description,
        ...sections.map((section) => `${section.title ?? ''} ${section.text}`),
      ].join(' '),
    );
    if (!terms.every((term) => corpus.includes(term))) continue;

    let best: { section: SearchSection; score: number } | null = null;
    const titleMatches = terms.every((term) => title.includes(term));
    const titleScore =
      (titleMatches ? 10_000 : 0) +
      (title === normalizedQuery ? 120 : title.includes(normalizedQuery) ? 80 : 0) +
      terms.filter((term) => title.includes(term)).length * 15;
    const aliasScore =
      (aliases.includes(normalizedQuery) ? 40 : 0) +
      terms.filter((term) => aliases.includes(term)).length * 5;
    for (const section of sections.length
      ? sections
      : [{ id: null, title: null, text: document.description }]) {
      const sectionTitle = normalizeDocsSearch(section.title ?? '');
      const body = normalizeDocsSearch(section.text);
      const score =
        titleScore +
        aliasScore +
        (terms.every((term) => sectionTitle.includes(term)) ? 1_000 : 0) +
        (sectionTitle.includes(normalizedQuery) ? 55 : 0) +
        terms.filter((term) => sectionTitle.includes(term)).length * 10 +
        (terms.every((term) => body.includes(term)) ? 100 : 0) +
        (body.includes(normalizedQuery) ? 10 : 0) +
        terms.filter((term) => body.includes(term)).length * 2;
      if (!best || score > best.score) best = { section, score };
    }
    if (!best) continue;
    const directTitleMatch = titleMatches;
    const section = best.section;
    const sectionId = directTitleMatch ? null : section.id;
    results.push({
      document: summarizeDoc(document),
      title: document.title,
      href: `${docsPath(locale, document.slug)}${sectionId ? `#${encodeURIComponent(sectionId)}` : ''}`,
      excerpt: excerptFor(
        directTitleMatch ? document.description : section.text || document.description,
        terms,
      ),
      sectionTitle: sectionId ? section.title : null,
      sectionId,
      score: best.score,
    });
  }
  return results.sort(
    (a, b) =>
      b.score - a.score ||
      a.document.order - b.document.order ||
      a.document.slug.localeCompare(b.document.slug),
  );
}
