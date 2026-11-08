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
  type DocsDatesSnapshot,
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

function editorialFixture(englishBody = 'Original documentation.') {
  const project = mkdtempSync(join(tmpdir(), 'boutlet-docs-editorial-'));
  for (const locale of ['en', 'ja']) {
    const path = join(project, `app/docs/content/${locale}/overview.md`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(
      path,
      source(
        locale === 'en' ? englishBody : 'Original translation.',
        '2020-01-01T00:00:00.000Z',
        locale,
      ),
    );
  }
  mkdirSync(join(project, 'scripts'));
  const snapshot: DocsDatesSnapshot = {
    version: 1,
    documents: Object.fromEntries(
      Object.entries(currentDocsDateEntries(project)).map(([key, entry]) => [
        key,
        { ...entry, sourceCommit: 'a'.repeat(40) },
      ]),
    ),
  };
  writeFileSync(
    join(project, DOCS_DATES_SNAPSHOT),
    JSON.stringify(snapshot, null, 2) + '\n',
  );
  return {
    project,
    snapshot,
    en: join(project, 'app/docs/content/en/overview.md'),
    ja: join(project, 'app/docs/content/ja/overview.md'),
  };
}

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
    const ja = join(project, 'app/docs/content/ja/overview.md');
    writeFileSync(
      ja,
      source('An editorial Japanese update.', '2020-01-01T00:00:00.000Z', 'ja'),
    );
    const editorial = updateDocsDates({
      project,
      mode: 'record-edit',
      revision: 'ja-editorial',
      updatedAt: '2020-01-06T00:00:00Z',
      now: new Date('2020-01-08T00:00:00Z'),
      write: true,
    });
    writeFileSync(
      en,
      source('Later committed English text.', '2020-01-03T00:00:00.000Z'),
    );
    git(['add', '.']);
    git(['commit', '--quiet', '-m', 'Later content commit'], '2020-01-07T00:00:00Z');
    const later = updateDocsDates({
      project,
      repo: project,
      mode: 'record',
      commit: git(['rev-parse', 'HEAD']),
      now: new Date('2020-01-08T00:00:00Z'),
      write: true,
    });
    assert.deepEqual(
      later.documents['ja/overview'],
      editorial.documents['ja/overview'],
      'Git recording must retain unchanged editorial provenance',
    );
    assert.equal(later.documents['en/overview'].editorialRevision, undefined);
    assert.match(later.documents['en/overview'].sourceCommit!, /^[a-f0-9]{40}$/);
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
    writeFileSync(
      doc,
      source('![Diagram](/docs/editor/example.svg)\n\n<!-- post-example: paywall -->'),
    );
    const asset = join(project, 'public/docs/editor/example.svg');
    mkdirSync(dirname(asset), { recursive: true });
    writeFileSync(asset, '<svg>original public drawing</svg>');
    const compiler = join(project, 'app/.server/services/docs/docs-core.tsx');
    mkdirSync(dirname(compiler), { recursive: true });
    writeFileSync(compiler, '// committed compiler fixture');
    const exampleSources = [
      'app/.server/services/docs/editor-examples.ts',
      'app/.server/services/docs/editor-examples.generated.json',
      'app/common/fixtures/paywall-reader-examples.ts',
    ];
    for (const path of exampleSources) {
      const file = join(project, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, '// committed example dependency');
    }
    mkdirSync(join(project, 'scripts'));
    git(['init', '--quiet']);
    git(['add', '.']);
    git(['commit', '--quiet', '-m', 'Commit content and rendered dependencies']);
    const commit = git(['rev-parse', 'HEAD']);
    updateDocsDates({ project, repo: project, mode: 'backfill', write: true });
    const paywallFixture = join(project, exampleSources[2]);
    // The media change makes this rendered entry stale. Its shared sample source
    // must still match the selected commit before any revision can be recorded.
    writeFileSync(asset, '<svg>uncommitted replacement</svg>');
    writeFileSync(paywallFixture, '// uncommitted payment example');
    assert.throws(
      () => updateDocsDates({ project, repo: project, mode: 'record', commit }),
      /content dependency does not match verified commit.*paywall-reader-examples/,
    );
    writeFileSync(paywallFixture, '// committed example dependency');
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

test('uncommitted editorial revisions date only changed and new documents without inventing Git provenance', () => {
  const f = editorialFixture();
  try {
    writeFileSync(f.en, source('An uncommitted editorial change.'));
    const added = join(f.project, 'app/docs/content/ko/overview.md');
    mkdirSync(dirname(added), { recursive: true });
    writeFileSync(
      added,
      '<!-- docs: {"id":"overview","locale":"ko"} -->\n\n# Overview\n\n새 번역 문서입니다.\n',
    );
    const before = readFileSync(f.en, 'utf8'),
      beforeSnapshot = readFileSync(join(f.project, DOCS_DATES_SNAPSHOT), 'utf8');
    const options = {
      project: f.project,
      mode: 'record-edit' as const,
      revision: 'docs-editor-paywall-20200102',
      updatedAt: '2020-01-02T12:34:56.000Z',
      now: new Date('2040-01-01T00:00:00Z'),
    };
    const dry = updateDocsDates(options);
    assert.equal(readFileSync(f.en, 'utf8'), before);
    assert.equal(
      readFileSync(join(f.project, DOCS_DATES_SNAPSHOT), 'utf8'),
      beforeSnapshot,
    );
    assert.equal(dry.documents['en/overview'].updatedAt, options.updatedAt);
    assert.deepEqual(dry.documents['ja/overview'], f.snapshot.documents['ja/overview']);
    assert.deepEqual(dry.documents['ko/overview'].editorialRevision, {
      id: options.revision,
      updatedAt: options.updatedAt,
    });
    assert.equal(Object.hasOwn(dry.documents['en/overview'], 'sourceCommit'), false);
    const saved = updateDocsDates({ ...options, write: true });
    assert.doesNotThrow(() =>
      assertDocsDatesSnapshot(currentDocsDateEntries(f.project), saved),
    );
    assert.equal(metadataDate(readFileSync(added, 'utf8')), options.updatedAt);
    assert.equal(
      readFileSync(f.ja, 'utf8'),
      source('Original translation.', '2020-01-01T00:00:00.000Z', 'ja'),
    );
    const noChange = updateDocsDates({
      ...options,
      revision: 'another-unneeded-record',
      updatedAt: '2020-01-03T00:00:00Z',
      write: true,
    });
    assert.deepEqual(
      noChange,
      saved,
      'unchanged content must retain its previous date and exact provenance',
    );
  } finally {
    rmSync(f.project, { recursive: true, force: true });
  }
});

function metadataDate(markdown: string): string {
  return JSON.parse(markdown.match(/^<!-- docs: (.+) -->/)![1]).updatedAt;
}

test('editorial recording rejects omitted, invalid, future and backwards edit claims before writing', () => {
  const cases = [
    { revision: undefined, updatedAt: '2020-01-02T00:00:00Z' },
    { revision: '', updatedAt: '2020-01-02T00:00:00Z' },
    { revision: 'unsafe\nlabel', updatedAt: '2020-01-02T00:00:00Z' },
    { revision: 'edit', updatedAt: undefined },
    { revision: 'edit', updatedAt: '2020-01-02' },
    { revision: 'edit', updatedAt: '2020-02-30T00:00:00Z' },
    { revision: 'edit', updatedAt: '2020-01-02T00:00:00+00:00' },
    { revision: 'edit', updatedAt: '2020-01-04T00:00:00Z' },
    { revision: 'edit', updatedAt: '2019-12-31T23:59:59Z' },
  ];
  for (const entry of cases) {
    const f = editorialFixture();
    try {
      writeFileSync(f.en, source('Changed, but not yet recorded.'));
      const before = readFileSync(f.en, 'utf8'),
        snapshot = readFileSync(join(f.project, DOCS_DATES_SNAPSHOT), 'utf8');
      assert.throws(() =>
        updateDocsDates({
          project: f.project,
          mode: 'record-edit',
          ...entry,
          now: new Date('2020-01-03T00:00:00Z'),
          write: true,
        }),
      );
      assert.equal(readFileSync(f.en, 'utf8'), before);
      assert.equal(readFileSync(join(f.project, DOCS_DATES_SNAPSHOT), 'utf8'), snapshot);
    } finally {
      rmSync(f.project, { recursive: true, force: true });
    }
  }
});

test('an editorial date-only change and reusing one immutable editorial record for new content are rejected', () => {
  const f = editorialFixture();
  try {
    const options = {
      project: f.project,
      mode: 'record-edit' as const,
      revision: 'edit-one',
      updatedAt: '2020-01-02T00:00:00Z',
      now: new Date('2020-01-03T00:00:00Z'),
      write: true,
    };
    writeFileSync(f.en, source('Original documentation.', '2020-01-02T00:00:00Z'));
    assert.throws(() => updateDocsDates(options), /Date changed without content/);
    writeFileSync(f.en, source('The first actual edit.'));
    updateDocsDates(options);
    writeFileSync(f.en, source('A different later edit.', options.updatedAt));
    assert.throws(() => updateDocsDates(options), /already records different content/);
    const next = updateDocsDates({
      ...options,
      revision: 'edit-two',
      updatedAt: '2020-01-03T00:00:00Z',
    });
    assert.equal(next.documents['en/overview'].editorialRevision!.id, 'edit-two');
    assert.deepEqual(next.documents['ja/overview'], f.snapshot.documents['ja/overview']);
  } finally {
    rmSync(f.project, { recursive: true, force: true });
  }
});

test('snapshot v1 validates exactly one Git or editorial provenance tied to its recorded timestamp and content hash', () => {
  const current = {
    'en/overview': { updatedAt: '2020-01-01T00:00:00Z', contentHash: 'content' },
  };
  const entry = {
    ...current['en/overview'],
    editorialRevision: {
      id: 'editorial-one',
      updatedAt: current['en/overview'].updatedAt,
    },
  };
  const snapshot = { version: 1 as const, documents: { 'en/overview': entry } };
  assert.doesNotThrow(() => assertDocsDatesSnapshot(current, snapshot));
  for (const malformed of [
    { ...entry, editorialRevision: undefined },
    { ...entry, sourceCommit: 'a'.repeat(40) },
    { ...entry, editorialRevision: { id: '', updatedAt: entry.updatedAt } },
    {
      ...entry,
      editorialRevision: { id: 'editorial-one', updatedAt: '2020-01-02T00:00:00Z' },
    },
    { ...entry, contentHash: 'changed' },
  ])
    assert.throws(
      () =>
        assertDocsDatesSnapshot(current, {
          version: 1,
          documents: { 'en/overview': malformed },
        }),
      /stale/,
    );
});

test('uncommitted public media changes receive an explicit editorial revision without touching unrelated translations', () => {
  const f = editorialFixture('![Diagram](/docs/editor/example.svg)');
  try {
    const path = join(f.project, 'public/docs/editor/example.svg');
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, '<svg>changed example</svg>');
    const saved = updateDocsDates({
      project: f.project,
      mode: 'record-edit',
      revision: 'image-edit',
      updatedAt: '2020-01-02T00:00:00Z',
      now: new Date('2020-01-03T00:00:00Z'),
      write: true,
    });
    assert.equal(saved.documents['en/overview'].editorialRevision!.id, 'image-edit');
    assert.deepEqual(saved.documents['ja/overview'], f.snapshot.documents['ja/overview']);
    assert.doesNotThrow(() =>
      assertDocsDatesSnapshot(currentDocsDateEntries(f.project), saved),
    );
  } finally {
    rmSync(f.project, { recursive: true, force: true });
  }
});
