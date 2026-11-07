import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { compileDocsSources } from '../app/.server/services/docs/docs-core';
import { isDocsLocale } from '../app/lib/docs/locales';
import { docsPath } from '../app/lib/docs/paths';
import {
  assertDocsDatesNotFuture,
  assertDocsDatesSnapshot,
  currentDocsDateEntries,
  DOCS_DATES_SNAPSHOT,
  type DocsDatesSnapshot,
} from './docs-dates';

const projectDirectory = dirname(dirname(fileURLToPath(import.meta.url)));
const contentDirectory = join(projectDirectory, 'app/docs/content');

function readMarkdown(directory: string): Record<string, string> {
  const sources: Record<string, string> = {};
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) Object.assign(sources, readMarkdown(path));
    else if (entry.isFile() && entry.name.endsWith('.md')) {
      sources[`content/${relative(contentDirectory, path).replaceAll('\\', '/')}`] =
        readFileSync(path, 'utf8');
    }
  }
  return sources;
}

const corpus = compileDocsSources(readMarkdown(contentDirectory));
assertDocsDatesNotFuture(
  corpus.map(({ document }) => document),
  new Date(),
);
assertDocsDatesSnapshot(
  currentDocsDateEntries(projectDirectory),
  JSON.parse(
    readFileSync(join(projectDirectory, DOCS_DATES_SNAPSHOT), 'utf8'),
  ) as DocsDatesSnapshot,
);
const documents = new Map(
  corpus.map(({ document }) => [`${document.locale}/${document.slug}`, document]),
);
const anchorIds = new Map(
  corpus.map(({ document }) => [
    `${document.locale}/${document.slug}`,
    new Set([...document.html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1])),
  ]),
);

for (const { document } of corpus) {
  for (const match of document.html.matchAll(/<a\s[^>]*href="([^"]+)"/g)) {
    const href = match[1];
    if (!href.startsWith('#') && !href.startsWith('/docs/')) continue;
    const url = new URL(
      href,
      `https://docs.invalid${docsPath(document.locale, document.slug)}`,
    );
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (parts[0] !== 'docs') continue;
    if (parts[1] && !isDocsLocale(parts[1])) {
      throw new Error(
        `Unsupported document locale in ${document.locale}/${document.slug}: ${href}`,
      );
    }
    if (!parts[1]) continue;
    const slug =
      (parts[2] === 'raw'
        ? parts.slice(3).join('/').replace(/\.md$/, '')
        : parts.slice(2).join('/')) || 'overview';
    if (slug === 'search') continue;
    const targetKey = `${parts[1]}/${slug}`;
    if (!documents.has(targetKey))
      throw new Error(
        `Broken document link in ${document.locale}/${document.slug}: ${href}`,
      );
    if (
      url.hash &&
      !anchorIds.get(targetKey)?.has(decodeURIComponent(url.hash.slice(1)))
    ) {
      throw new Error(
        `Broken heading link in ${document.locale}/${document.slug}: ${href}`,
      );
    }
  }
}

const locales = new Set(corpus.map(({ document }) => document.locale));
console.info(
  `Validated ${corpus.length} Markdown documents across ${locales.size} locales, including internal document links and heading anchors.`,
);
