import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

import { compileDoc } from '../../app/.server/services/docs/docs-core';
import {
  assertDocsDatesNotFuture,
  assertDocsDatesSnapshot,
  currentDocsDateEntries,
  DOCS_DATES_SNAPSHOT,
  docsContentHash,
  lastDocsContentCommit,
  sourceWithoutDates,
  updateDocsDates,
} from '../docs-dates';

const source = (
  body = 'Original documentation.',
  updatedAt = '2020-01-01T00:00:00.000Z',
  locale = 'en',
) =>
  `<!-- docs: ${JSON.stringify({ id: 'overview', locale, updatedAt })} -->\n\n# Overview\n\n${body}\n`;

test('persistent rendered-content hashes ignore date/build changes but track real text, examples and public media bytes', () => {
  const a = compileDoc(source(), 'en', 'overview').document;
  const b = compileDoc(
    source(undefined, '2026-11-07T00:00:00.000Z'),
    'en',
    'overview',
  ).document;
  assert.equal(docsContentHash(a), docsContentHash(b));
  assert.notEqual(
    docsContentHash(a),
    docsContentHash(compileDoc(source('Changed content.'), 'en', 'overview').document),
  );
  const example = compileDoc(
    source('<!-- post-example: headings -->'),
    'en',
    'overview',
  ).document;
  const changed = structuredClone(example);
  const post = changed.content!.find((part) => part.kind === 'post-example')!;
  if (post.kind !== 'post-example') return assert.fail('missing example');
  post.example.label = 'A changed visible example label';
  assert.notEqual(docsContentHash(example), docsContentHash(changed));
  assert.notEqual(
    docsContentHash(example, { '/docs/editor/diagram.svg': 'original-bytes' }),
    docsContentHash(example, { '/docs/editor/diagram.svg': 'replaced-bytes' }),
  );
  assert.notEqual(
    docsContentHash(example),
    docsContentHash({
      ...example,
      markdown: example.markdown + '\nChanged canonical example text.',
    }),
  );
});

test('snapshot checks catch stale body/date/dependency snapshots and allow independent translation timestamps', () => {
  const current = {
    'en/overview': { updatedAt: '2020-01-01T00:00:00.000Z', contentHash: 'en' },
    'ja/overview': { updatedAt: '2020-01-02T00:00:00.000Z', contentHash: 'ja' },
  };
  const snapshot = {
    version: 1 as const,
    documents: Object.fromEntries(
      Object.entries(current).map(([key, entry]) => [
        key,
        { ...entry, sourceCommit: 'a'.repeat(40) },
      ]),
    ),
  };
  assert.doesNotThrow(() => assertDocsDatesSnapshot(current, snapshot));
  assert.throws(
    () =>
      assertDocsDatesSnapshot(
        {
          ...current,
          'en/overview': { ...current['en/overview'], contentHash: 'changed' },
        },
        snapshot,
      ),
    /stale/,
  );
  assert.throws(
    () =>
      assertDocsDatesSnapshot(
        {
          ...current,
          'ja/overview': {
            ...current['ja/overview'],
            updatedAt: '2020-01-03T00:00:00.000Z',
          },
        },
        snapshot,
      ),
    /stale/,
  );
  assert.throws(
    () => assertDocsDatesSnapshot({ 'en/overview': current['en/overview'] }, snapshot),
    /document set changed/,
  );
});

test('a supplied validation clock rejects future revision and publication dates without rewriting metadata', () => {
  const document = compileDoc(source(), 'en', 'overview').document;
  const now = new Date('2020-01-02T00:00:00Z');
  assert.doesNotThrow(() => assertDocsDatesNotFuture([document], now));
  assert.throws(
    () =>
      assertDocsDatesNotFuture([{ ...document, updatedAt: '2020-01-03T00:00:00Z' }], now),
    /future.*updatedAt/,
  );
  assert.throws(
    () =>
      assertDocsDatesNotFuture(
        [{ ...document, publishedAt: '2020-01-03T00:00:00Z' }],
        now,
      ),
    /future.*publishedAt/,
  );
  assert.equal(document.updatedAt, '2020-01-01T00:00:00.000Z');
  assert.equal(Object.hasOwn(document, 'publishedAt'), false);
});

test('Git backfill ignores date-only commits, persists actual revision dates and records only changed locale bodies', () => {
  const project = mkdtempSync(join(tmpdir(), 'boutlet-docs-dates-'));
  const git = (args: string[], date = '2020-01-01T00:00:00Z') =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Docs fixture',
        '-c',
        'user.email=docs@example.invalid',
        '-c',
        'commit.gpgsign=false',
        '-c',
        'core.hooksPath=/dev/null',
        ...args,
      ],
      {
        cwd: project,
        encoding: 'utf8',
        env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
      },
    ).trim();
  try {
    git(['init', '--quiet']);
    for (const locale of ['en', 'ja']) {
      const path = join(project, `app/docs/content/${locale}/overview.md`);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(
        path,
        source('Original documentation.', '2020-01-01T00:00:00.000Z', locale),
      );
    }
    mkdirSync(join(project, 'scripts'));
    git(['add', '.']);
    git(['commit', '--quiet', '-m', 'Original content']);
    const original = git(['rev-parse', 'HEAD']);
    const en = join(project, 'app/docs/content/en/overview.md');
    writeFileSync(en, source('Original documentation.', '2020-01-02T00:00:00.000Z'));
    git(['add', '.']);
    git(['commit', '--quiet', '-m', 'Metadata dates only'], '2020-01-02T00:00:00Z');
    assert.equal(
      lastDocsContentCommit(project, 'app/docs/content/en/overview.md').commit,
      original,
    );
    const before = readFileSync(en, 'utf8');
    const dry = updateDocsDates({ project, repo: project, mode: 'backfill' });
    assert.equal(dry.documents['en/overview'].updatedAt, '2020-01-01T00:00:00.000Z');
    assert.equal(readFileSync(en, 'utf8'), before, 'dry run must not change files');
    updateDocsDates({ project, repo: project, mode: 'backfill', write: true });
    writeFileSync(en, source('Actually changed English text.'));
    git(['add', '.']);
    git(['commit', '--quiet', '-m', 'English content update'], '2020-01-03T00:00:00Z');
    const changed = git(['rev-parse', 'HEAD']);
    const recorded = updateDocsDates({
      project,
      repo: project,
      mode: 'record',
      commit: changed,
      write: true,
    });
    assert.equal(recorded.documents['en/overview'].updatedAt, '2020-01-03T00:00:00.000Z');
    assert.equal(recorded.documents['ja/overview'].updatedAt, '2020-01-01T00:00:00.000Z');
    assert.equal(recorded.documents['ja/overview'].sourceCommit, original);
    const saved = JSON.parse(readFileSync(join(project, DOCS_DATES_SNAPSHOT), 'utf8'));
    assert.doesNotThrow(() =>
      assertDocsDatesSnapshot(currentDocsDateEntries(project), saved),
    );
    writeFileSync(
      en,
      source('Actually changed English text.', '2020-01-04T00:00:00.000Z'),
    );
    assert.throws(
      () => updateDocsDates({ project, repo: project, mode: 'record', commit: changed }),
      /Date changed without content/,
    );
    writeFileSync(en, source('Uncommitted unrelated body.', '2020-01-03T00:00:00.000Z'));
    assert.throws(
      () => updateDocsDates({ project, repo: project, mode: 'record', commit: changed }),
      /does not match verified commit/,
    );
    writeFileSync(
      en,
      source('Actually changed English text.', '2020-01-03T00:00:00.000Z'),
    );
    const added = join(project, 'app/docs/content/ko/overview.md');
    mkdirSync(dirname(added), { recursive: true });
    writeFileSync(
      added,
      '<!-- docs: {"id":"overview","locale":"ko"} -->\n\n# Overview\n\n새 문서입니다.\n',
    );
    git(['add', '.']);
    git(['commit', '--quiet', '-m', 'Add Korean document'], '2020-01-05T00:00:00Z');
    const addedCommit = git(['rev-parse', 'HEAD']);
    const withNew = updateDocsDates({
      project,
      repo: project,
      mode: 'record',
      commit: addedCommit,
      write: true,
    });
    assert.equal(withNew.documents['ko/overview'].updatedAt, '2020-01-05T00:00:00.000Z');
    assert.equal(withNew.documents['en/overview'].updatedAt, '2020-01-03T00:00:00.000Z');
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test('date-only metadata does not become content-change evidence', () => {
  assert.equal(
    sourceWithoutDates(source()),
    sourceWithoutDates(source(undefined, '2026-11-07T00:00:00.000Z')),
  );
});

test('a record commit must match current rendered dependencies and public asset bytes, not merely touch their paths', () => {
  const project = mkdtempSync(join(tmpdir(), 'boutlet-docs-dependencies-'));
  const git = (args: string[]) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Docs fixture',
        '-c',
        'user.email=docs@example.invalid',
        '-c',
        'commit.gpgsign=false',
        '-c',
        'core.hooksPath=/dev/null',
        ...args,
      ],
      {
        cwd: project,
        encoding: 'utf8',
        env: {
          ...process.env,
          GIT_AUTHOR_DATE: '2020-01-01T00:00:00Z',
          GIT_COMMITTER_DATE: '2020-01-01T00:00:00Z',
        },
      },
    ).trim();
  try {
    const doc = join(project, 'app/docs/content/en/overview.md');
    mkdirSync(dirname(doc), { recursive: true });
    writeFileSync(doc, source('![Diagram](/docs/editor/example.svg)'));
    const asset = join(project, 'public/docs/editor/example.svg');
    mkdirSync(dirname(asset), { recursive: true });
    writeFileSync(asset, '<svg>original public drawing</svg>');
    const compiler = join(project, 'app/.server/services/docs/docs-core.tsx');
    mkdirSync(dirname(compiler), { recursive: true });
    writeFileSync(compiler, '// committed compiler fixture');
    mkdirSync(join(project, 'scripts'));
    git(['init', '--quiet']);
    git(['add', '.']);
    git(['commit', '--quiet', '-m', 'Commit content and rendered dependencies']);
    const commit = git(['rev-parse', 'HEAD']);
    updateDocsDates({ project, repo: project, mode: 'backfill', write: true });
    writeFileSync(asset, '<svg>uncommitted replacement</svg>');
    assert.throws(
      () => updateDocsDates({ project, repo: project, mode: 'record', commit }),
      /content dependency does not match verified commit/,
    );
    writeFileSync(compiler, '// uncommitted compiler');
    assert.throws(
      () => updateDocsDates({ project, repo: project, mode: 'record', commit }),
      /content dependency does not match verified commit/,
    );
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});
