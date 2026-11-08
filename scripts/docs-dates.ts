import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { z } from 'zod';

import { compileDocsSources } from '../app/.server/services/docs/docs-core';
import type { CompiledDoc } from '../app/lib/docs/types';

const METADATA = /^\uFEFF?\s*<!--\s*docs:\s*([\s\S]*?)-->\s*/u;
const EXAMPLE_SOURCES = [
  'app/.server/services/docs/editor-examples.ts',
  'app/.server/services/docs/editor-examples.generated.json',
  'app/common/fixtures/paywall-reader-examples.ts',
];
export const DOCS_DATES_SNAPSHOT = 'scripts/docs-dates.snapshot.json';
type DocsDateProvenance = {
  sourceCommit?: string;
  /** An explicit editorial revision is not a Git object or a public release claim. */
  editorialRevision?: { id: string; updatedAt: string };
};
type DocsDateEntry = { updatedAt: string; contentHash: string } & DocsDateProvenance;
export type DocsDatesSnapshot = {
  version: 1;
  documents: Record<string, DocsDateEntry>;
};
type Sources = Record<string, string>;
type CurrentDateEntries = Record<string, { updatedAt: string; contentHash: string }>;
const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');
const utcTimestamp = z.string().datetime({ offset: false });
const validRevisionId = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.trim() === value &&
  value.length > 0 &&
  value.length <= 160 &&
  !/\p{Cc}/u.test(value);
const validUtcTimestamp = (value: unknown): value is string =>
  utcTimestamp.safeParse(value).success && Number.isFinite(Date.parse(value as string));

function hasValidProvenance(entry: DocsDateEntry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
  const git =
    typeof entry.sourceCommit === 'string' &&
    /^[a-f0-9]{40,64}$/.test(entry.sourceCommit);
  const edit = entry.editorialRevision;
  const editorial =
    edit &&
    typeof edit === 'object' &&
    !Array.isArray(edit) &&
    validRevisionId(edit.id) &&
    validUtcTimestamp(edit.updatedAt) &&
    edit.updatedAt === entry.updatedAt;
  return (git && edit === undefined) || (editorial && entry.sourceCommit === undefined);
}

function provenance(entry: DocsDateEntry): DocsDateProvenance {
  if (!hasValidProvenance(entry)) throw new Error('Invalid docs date provenance');
  return entry.sourceCommit !== undefined
    ? { sourceCommit: entry.sourceCommit }
    : { editorialRevision: { ...entry.editorialRevision! } };
}
const canonical = (value: unknown): string =>
  Array.isArray(value)
    ? `[${value.map(canonical).join(',')}]`
    : value && typeof value === 'object'
      ? `{${Object.entries(value)
          .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
          .map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`)
          .join(',')}}`
      : JSON.stringify(value);

/** Dates and build time do not participate. Include actual example documents/assets and expanded Markdown. */
export function docsContentHash(
  document: CompiledDoc,
  publicAssets: Record<string, string> = {},
) {
  const {
    updatedAt: _updatedAt,
    publishedAt: _publishedAt,
    availableLanguages: _languages,
    ...content
  } = document;
  return hash(
    canonical({
      ...content,
      markdown: document.markdown.replace(METADATA, ''),
      publicAssets,
    }),
  );
}

export function readDocsDateSources(project: string): Sources {
  const content = join(project, 'app/docs/content');
  const sources: Sources = {};
  const visit = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile() && entry.name.endsWith('.md'))
        sources[`content/${relative(content, path).replaceAll('\\', '/')}`] =
          readFileSync(path, 'utf8');
    }
  };
  visit(content);
  return sources;
}

function localAssetHashes(project: string, document: CompiledDoc) {
  const urls = new Set<string>();
  const visit = (value: unknown) => {
    if (typeof value === 'string') {
      if (value.startsWith('/docs/')) urls.add(value.split(/[?#]/)[0]);
      for (const match of value.matchAll(/\((\/docs\/[^\s)'"?#]+)(?:[?#][^)]*)?\)/gu))
        urls.add(match[1]);
    } else if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === 'object') Object.values(value).forEach(visit);
  };
  visit(document.content);
  visit(document.markdown);
  const publicDirectory = resolve(project, 'public');
  return Object.fromEntries(
    [...urls].sort().flatMap((url) => {
      const path = resolve(publicDirectory, `.${url}`);
      if (!path.startsWith(`${publicDirectory}${sep}`) || !existsSync(path)) return [];
      return [[url, hash(readFileSync(path))]];
    }),
  );
}

export function currentDocsDateEntries(
  project: string,
  sources = readDocsDateSources(project),
): CurrentDateEntries {
  return Object.fromEntries(
    compileDocsSources(sources)
      .map(({ document }) => [
        `${document.locale}/${document.slug}`,
        {
          updatedAt: document.updatedAt,
          contentHash: docsContentHash(document, localAssetHashes(project, document)),
        },
      ])
      .sort(([a], [b]) => String(a).localeCompare(String(b), 'en')),
  );
}

export function assertDocsDatesSnapshot(
  current: ReturnType<typeof currentDocsDateEntries>,
  snapshot: DocsDatesSnapshot,
) {
  if (snapshot?.version !== 1 || !snapshot.documents)
    throw new Error('Unsupported docs date snapshot');
  if (
    Object.keys(current).sort().join('\n') !==
    Object.keys(snapshot.documents).sort().join('\n')
  )
    throw new Error(
      'Docs date snapshot document set changed. Record a verified content commit or explicit editorial revision with scripts/docs-dates.ts.',
    );
  for (const [key, entry] of Object.entries(current)) {
    const saved = snapshot.documents[key];
    if (
      !hasValidProvenance(saved) ||
      saved.contentHash !== entry.contentHash ||
      saved.updatedAt !== entry.updatedAt
    )
      throw new Error(
        `Document content/date snapshot is stale: ${key}. Record a verified Git commit with --record, or an actual editorial revision with --record-edit --revision <label> --updated-at <edit-UTC-time>. Never use build, request or filesystem time.`,
      );
  }
}

/** Clock is used only to reject invalid future claims, never to generate revision/publication metadata. */
export function assertDocsDatesNotFuture(
  documents: Pick<CompiledDoc, 'locale' | 'slug' | 'updatedAt' | 'publishedAt'>[],
  now: Date,
) {
  if (!Number.isFinite(now.getTime()))
    throw new Error('Invalid documentation date-validation clock');
  for (const document of documents)
    for (const field of ['updatedAt', 'publishedAt'] as const) {
      const value = document[field];
      if (value === undefined) continue;
      const timestamp = Date.parse(value);
      if (!Number.isFinite(timestamp) || timestamp > now.getTime())
        throw new Error(
          `Invalid or future documentation date: ${document.locale}/${document.slug} ${field}`,
        );
    }
}

function metadata(source: string) {
  const match = source.match(METADATA);
  if (!match) throw new Error('Missing docs metadata');
  return { match, value: JSON.parse(match[1]) as Record<string, unknown> };
}
export function sourceWithoutDates(source: string) {
  const { match, value } = metadata(source);
  delete value.updatedAt;
  delete value.publishedAt;
  return canonical({ metadata: value, body: source.slice(match[0].length) });
}
const replaceDate = (source: string, updatedAt: string) => {
  const { match, value } = metadata(source);
  value.updatedAt = updatedAt;
  return `<!-- docs: ${JSON.stringify(value)} -->\n\n${source.slice(match[0].length)}`;
};
const git = (repo: string, args: string[]) =>
  execFileSync('git', args, {
    cwd: repo,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  }).trim();
const gitSource = (repo: string, revision: string, path: string) => {
  try {
    return execFileSync('git', ['show', `${revision}:${path}`], {
      cwd: repo,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
};

/** Ignore date-only metadata commits; commit timestamps are evidence, not public-release timestamps. */
export function lastDocsContentCommit(repo: string, path: string) {
  const history = git(repo, ['log', '--format=%H', '--', path])
    .split('\n')
    .filter(Boolean);
  for (const commit of history) {
    const after = gitSource(repo, commit, path);
    if (after === null) continue;
    const before = gitSource(repo, `${commit}^`, path);
    if (before === null || sourceWithoutDates(after) !== sourceWithoutDates(before))
      return {
        commit,
        updatedAt: new Date(
          git(repo, ['show', '-s', '--format=%cI', commit]),
        ).toISOString(),
      };
  }
  throw new Error(`No verified content commit: ${path}`);
}

function assertCommitContent(
  repo: string,
  commit: string,
  project: string,
  path: string,
  source: string,
) {
  const committed = gitSource(repo, commit, path);
  if (committed === null || sourceWithoutDates(source) !== sourceWithoutDates(committed))
    throw new Error(`Current document does not match verified commit ${commit}: ${path}`);
  const key = path.replace(/^app\/docs\//, '');
  const [indexed] = compileDocsSources({ [key]: source });
  const dependencies = [
    'app/.server/services/docs/docs-core.tsx',
    ...(/<!--\s*post-example:/u.test(source) ? EXAMPLE_SOURCES : []),
    ...Object.keys(localAssetHashes(project, indexed.document)).map(
      (url) => `public${url}`,
    ),
  ];
  for (const dependency of dependencies) {
    const local = join(project, dependency);
    if (!existsSync(local)) continue;
    let saved: Buffer;
    try {
      saved = execFileSync('git', ['show', `${commit}:${dependency}`], {
        cwd: repo,
        stdio: ['ignore', 'pipe', 'ignore'],
        maxBuffer: 16 * 1024 * 1024,
      });
    } catch {
      throw new Error(
        `Content dependency is missing from verified commit: ${dependency}`,
      );
    }
    if (hash(readFileSync(local)) !== hash(saved))
      throw new Error(
        `Current content dependency does not match verified commit ${commit}: ${dependency}`,
      );
  }
}

/** Explicit maintenance only. Every mode is a dry run unless --write is present. */
export function updateDocsDates({
  project,
  repo,
  mode,
  commit,
  revision,
  updatedAt,
  write = false,
  now = new Date(),
}: {
  project: string;
  repo?: string;
  mode: 'backfill' | 'record' | 'record-edit';
  commit?: string;
  revision?: string;
  updatedAt?: string;
  write?: boolean;
  now?: Date;
}) {
  const sources = readDocsDateSources(project);
  const snapshotPath = join(project, DOCS_DATES_SNAPSHOT);
  const previous = existsSync(snapshotPath)
    ? (JSON.parse(readFileSync(snapshotPath, 'utf8')) as DocsDatesSnapshot)
    : null;
  if (
    previous &&
    (previous.version !== 1 ||
      !previous.documents ||
      typeof previous.documents !== 'object' ||
      Array.isArray(previous.documents))
  )
    throw new Error('Unsupported docs date snapshot');
  if (mode === 'backfill' && previous)
    throw new Error(
      'Dates already backfilled; use --record with a verified content commit.',
    );
  if (mode === 'record' && (!previous || !commit))
    throw new Error('--record requires an existing snapshot and --commit.');
  if (mode === 'record-edit') {
    if (!previous || !validRevisionId(revision) || !validUtcTimestamp(updatedAt))
      throw new Error(
        '--record-edit requires an existing snapshot, --revision and an explicit actual-edit --updated-at ISO UTC timestamp.',
      );
    if (commit)
      throw new Error(
        '--record-edit cannot claim a Git commit. Use --record for verified Git provenance.',
      );
    assertDocsDatesNotFuture(
      [{ locale: 'en', slug: 'editorial-revision', updatedAt }],
      now,
    );
  }
  if (mode !== 'record-edit' && !repo) throw new Error('Git date modes require --repo.');
  const origins: Record<string, DocsDateProvenance> = {};
  const selectedCommit = commit ? git(repo!, ['rev-parse', `${commit}^{commit}`]) : null;
  const selectedDate = selectedCommit
    ? new Date(git(repo!, ['show', '-s', '--format=%cI', selectedCommit])).toISOString()
    : null;
  const changedPaths = selectedCommit
    ? git(repo!, [
        'diff-tree',
        '--root',
        '--no-commit-id',
        '--name-only',
        '-r',
        selectedCommit,
      ]).split('\n')
    : [];
  // New docs acquire their first date only from the selected Git or explicit
  // editorial evidence; missing dates on existing docs remain hard errors.
  if (mode === 'record' || mode === 'record-edit')
    for (const [key, source] of Object.entries(sources)) {
      const id = key.replace(/^content\//, '').replace(/\.md$/, '');
      if (!previous!.documents[id] && metadata(source).value.updatedAt === undefined)
        sources[key] = replaceDate(
          source,
          mode === 'record-edit' ? updatedAt! : selectedDate!,
        );
    }
  const current = mode !== 'backfill' ? currentDocsDateEntries(project, sources) : null;
  for (const [key, source] of Object.entries(sources)) {
    const id = key.replace(/^content\//, '').replace(/\.md$/, '');
    const path = `app/docs/${key}`;
    let evidence: DocsDateProvenance & { updatedAt: string };
    if (mode === 'backfill') {
      const tracked = gitSource(repo!, 'HEAD', path);
      if (tracked === null || sourceWithoutDates(source) !== sourceWithoutDates(tracked))
        throw new Error(`Uncommitted or unmatched document content: ${path}`);
      const historical = lastDocsContentCommit(repo!, path);
      evidence = { sourceCommit: historical.commit, updatedAt: historical.updatedAt };
      if (/<!--\s*post-example:/u.test(source))
        for (const dependency of EXAMPLE_SOURCES) {
          const dependencyCommit = git(repo!, [
            'log',
            '-1',
            '--format=%H',
            '--',
            dependency,
          ]);
          const date = new Date(
            git(repo!, ['show', '-s', '--format=%cI', dependencyCommit]),
          ).toISOString();
          if (date > evidence.updatedAt)
            throw new Error(
              `Review later rendered-example dependency ${dependency} (${dependencyCommit}) for ${path}; do not infer its date from build time.`,
            );
        }
    } else {
      const saved = previous!.documents[id],
        entry = current![id];
      if (saved && !hasValidProvenance(saved))
        throw new Error(`Invalid docs date provenance: ${id}`);
      if (saved && saved.contentHash === entry.contentHash) {
        if (saved.updatedAt !== entry.updatedAt)
          throw new Error(`Date changed without content: ${id}`);
        origins[id] = provenance(saved);
        continue;
      }
      if (mode === 'record-edit') {
        if (saved && Date.parse(updatedAt!) < Date.parse(saved.updatedAt))
          throw new Error(`Content date would move backwards: ${id}`);
        if (
          saved?.editorialRevision?.id === revision &&
          Date.parse(saved.updatedAt) === Date.parse(updatedAt!)
        )
          throw new Error(`Editorial revision already records different content: ${id}`);
        evidence = {
          updatedAt: updatedAt!,
          editorialRevision: { id: revision!, updatedAt: updatedAt! },
        };
      } else {
        const relevant =
          changedPaths.includes(path) ||
          changedPaths.includes('app/.server/services/docs/docs-core.tsx') ||
          (/<!--\s*post-example:/u.test(source) &&
            changedPaths.some(
              (changed) =>
                EXAMPLE_SOURCES.includes(changed) || changed.startsWith('public/docs/'),
            ));
        if (!relevant)
          throw new Error(`Commit does not change a content source for ${id}`);
        assertCommitContent(repo!, selectedCommit!, project, path, source);
        if (saved && Date.parse(selectedDate!) < Date.parse(saved.updatedAt))
          throw new Error(`Content date would move backwards: ${id}`);
        evidence = { sourceCommit: selectedCommit!, updatedAt: selectedDate! };
      }
    }
    origins[id] =
      evidence.sourceCommit !== undefined
        ? { sourceCommit: evidence.sourceCommit }
        : { editorialRevision: evidence.editorialRevision! };
    sources[key] = replaceDate(source, evidence.updatedAt);
  }
  assertDocsDatesNotFuture(
    compileDocsSources(sources).map(({ document }) => document),
    now,
  );
  const entries = currentDocsDateEntries(project, sources);
  const snapshot: DocsDatesSnapshot = {
    version: 1,
    documents: Object.fromEntries(
      Object.entries(entries).map(([key, entry]) => [key, { ...entry, ...origins[key] }]),
    ),
  };
  if (write) {
    for (const [key, source] of Object.entries(sources)) {
      const path = join(project, 'app/docs', key);
      if (readFileSync(path, 'utf8') !== source) writeFileSync(path, source);
    }
    const serialized = `${JSON.stringify(snapshot, null, 2)}\n`;
    if (!existsSync(snapshotPath) || readFileSync(snapshotPath, 'utf8') !== serialized)
      writeFileSync(snapshotPath, serialized);
  }
  return snapshot;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2),
    option = (name: string) => {
      const value = args[args.indexOf(name) + 1];
      return value && !value.startsWith('--') ? value : undefined;
    };
  const modes = ['backfill', 'record', 'record-edit'] as const;
  const selectedModes = modes.filter((mode) => args.includes(`--${mode}`));
  if (selectedModes.length !== 1)
    throw new Error(
      'Usage: docs-dates.ts --backfill|--record --repo <git-checkout> [--commit <verified-content-commit>] [--write], or --record-edit --revision <label> --updated-at <actual-edit-ISO-UTC> [--write]. Never use execution time as an editorial timestamp.',
    );
  const project = dirname(dirname(fileURLToPath(import.meta.url)));
  const snapshot = updateDocsDates({
    project,
    repo: args.includes('--repo') ? resolve(option('--repo')) : project,
    mode: selectedModes[0],
    commit: args.includes('--commit') ? option('--commit') : undefined,
    revision: args.includes('--revision') ? option('--revision') : undefined,
    updatedAt: args.includes('--updated-at') ? option('--updated-at') : undefined,
    write: args.includes('--write'),
  });
  console.info(
    `${args.includes('--write') ? 'Recorded' : 'Reviewed dry run for'} ${Object.keys(snapshot.documents).length} independently dated documents.`,
  );
}
