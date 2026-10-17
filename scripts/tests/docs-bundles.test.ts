/// <reference types="node" />
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';

import {
  auditDocsPreviewIsolation,
  auditManifestIsolation,
  type BrowserManifest,
  DOCS_SERVER_MARKER,
  type DocsModuleMap,
  staticClosure,
  verifyDocsBundles,
  type ViteManifest,
} from '../verify-docs-bundles';

function manifests() {
  const manifest: ViteManifest = {
    'app/entry.client.tsx': {
      file: 'assets/entry.js',
      imports: ['_shared.js'],
    },
    'app/root.tsx': { file: 'assets/root.js', imports: ['_shared.js'] },
    'app/routes/layouts/default.tsx': { file: 'assets/default.js' },
    _shared: { file: 'assets/unused.js' },
    '_shared.js': { file: 'assets/shared.js' },
    'app/routes/docs/docs-layout.tsx': {
      file: 'assets/docs-layout.js',
      imports: ['_shared.js'],
    },
    'app/routes/docs/docs-page.tsx': { file: 'assets/docs-page.js' },
  };
  const browser: BrowserManifest = {
    entry: { module: '/assets/entry.js' },
    routes: {
      root: { id: 'root', module: '/assets/root.js' },
      'routes/layouts/default': {
        id: 'routes/layouts/default',
        parentId: 'root',
        module: '/assets/default.js',
      },
      'routes/docs/docs-layout': {
        id: 'routes/docs/docs-layout',
        parentId: 'root',
        module: '/assets/docs-layout.js',
      },
      'routes/docs/docs-page': {
        id: 'routes/docs/docs-page',
        parentId: 'routes/docs/docs-layout',
        module: '/assets/docs-page.js',
      },
    },
  };
  for (const [folder, page] of [
    ['home', 'home'],
    ['post', 'post'],
    ['channels', 'channels'],
    ['channels', 'channel-detail'],
  ]) {
    const id = `routes/pages/${folder}/${page}`;
    manifest[`app/${id}.tsx`] = { file: `assets/${page}.js` };
    browser.routes[id] = {
      id,
      parentId: 'routes/layouts/default',
      module: `/assets/${page}.js`,
    };
  }
  return { manifest, browser };
}

function previewManifests() {
  const { manifest, browser } = manifests();
  const previewKey = 'app/routes/docs/components/docs-post-example.tsx';
  manifest['app/routes/docs/docs-page.tsx'].dynamicImports = [previewKey];
  manifest[previewKey] = {
    file: 'assets/docs-post-example.js',
    imports: ['_post-renderer.js'],
  };
  manifest['_post-renderer.js'] = {
    file: 'assets/post-renderer.js',
    imports: ['_embeds.js'],
    dynamicImports: ['_payment.js'],
  };
  manifest['_embeds.js'] = { file: 'assets/embeds.js' };
  manifest['_payment.js'] = { file: 'assets/payment.js' };
  const modules: DocsModuleMap = {
    'assets/post-renderer.js': [
      'app/components/domain/post/renderer/post-document-renderer.tsx',
    ],
    'assets/embeds.js': ['app/components/ui/patterns/youtube-embed/youtube-embed.tsx'],
    'assets/payment.js': ['app/lib/web3/wallet-payment.ts'],
  };
  return { manifest, browser, modules, previewKey };
}

test('post examples lazily reuse the real renderer and embeds without loading payment UI', () => {
  const { manifest, browser, modules } = previewManifests();
  const report = auditDocsPreviewIsolation(manifest, browser, modules);
  assert.equal(report.initialDocsRoutesChecked, 2);
  assert.deepEqual(report.previewChunks, ['assets/docs-post-example.js']);
  assert.deepEqual(report.previewJavaScriptFiles, [
    'assets/docs-post-example.js',
    'assets/embeds.js',
    'assets/post-renderer.js',
  ]);
  assert.doesNotThrow(() => auditManifestIsolation(manifest, browser, modules));
});

test('ordinary docs cannot eagerly import the post example component', () => {
  const { manifest, browser, modules, previewKey } = previewManifests();
  manifest['app/routes/docs/docs-page.tsx'].imports = [previewKey];
  assert.throws(
    () => auditDocsPreviewIsolation(manifest, browser, modules),
    /Post example renderer .*docs-post-example.*eagerly loaded by document route routes\/docs\/docs-page/,
  );
});

test('React Router preload hints cannot pull example renderers into ordinary docs', () => {
  const { manifest, browser, modules } = previewManifests();
  browser.routes['routes/docs/docs-page'].imports = ['/assets/docs-post-example.js'];
  assert.throws(
    () => auditDocsPreviewIsolation(manifest, browser, modules),
    /Post example renderer .*docs-post-example.*eagerly loaded/,
  );
});

test('recorded modules detect a renderer merged into an ordinary docs shared chunk', () => {
  const { manifest, browser, modules } = previewManifests();
  modules['assets/shared.js'] = [
    'app/components/domain/post/renderer/post-document-renderer.tsx',
  ];
  assert.throws(
    () => auditDocsPreviewIsolation(manifest, browser, modules),
    /Post example renderer .*post-document-renderer.*eagerly loaded/,
  );
});

test('lazy read-only examples cannot import post editor modules', () => {
  const { manifest, browser, modules } = previewManifests();
  modules['assets/post-renderer.js'].push(
    'app/components/domain/post/editor/post-editor.tsx',
  );
  assert.throws(
    () => auditDocsPreviewIsolation(manifest, browser, modules),
    /Post editor module .*post-editor.*imported by a document post example/,
  );
});

test('shared editor translations and existing wallet setup are not treated as the editor engine', () => {
  const { manifest, browser, modules } = previewManifests();
  modules['assets/shared.js'] = [
    'app/locales/ko/editor/messages.json',
    'app/lib/web3/wagmi.ts',
  ];
  assert.doesNotThrow(() => auditDocsPreviewIsolation(manifest, browser, modules));
  modules['assets/shared.js'].push('app/components/domain/post/editor/post-editor.tsx');
  assert.throws(
    () => auditDocsPreviewIsolation(manifest, browser, modules),
    /Post editor module .*eagerly loaded by document route/,
  );
});

test('walks transitive static imports without pulling dynamic routes into the initial bundle', () => {
  const { manifest, browser } = manifests();
  manifest['_shared.js'].dynamicImports = ['app/routes/docs/docs-page.tsx'];
  const closure = staticClosure(manifest, ['app/root.tsx']);
  assert.deepEqual([...closure], ['app/root.tsx', '_shared.js']);
  const report = auditManifestIsolation(manifest, browser);
  assert.equal(report.docsRouteCount, 2);
  assert.equal(report.routes.length, 4);
  assert.ok(report.routes.every((route) => route.files.includes('assets/root.js')));
  assert.ok(report.routes.every((route) => route.files.includes('assets/default.js')));
  assert.ok(report.routes.every((route) => !route.files.includes('assets/docs-page.js')));
});

test('rejects a document imported indirectly through the root shared chunk', () => {
  const { manifest, browser } = manifests();
  manifest['_shared.js'].imports = ['app/routes/docs/docs-page.tsx'];
  assert.throws(
    () => auditManifestIsolation(manifest, browser),
    /Document source .*docs-page.*public route routes\/pages\/home\/home/,
  );
});

test('checks React Router preload assets and layout CSS as well as JS imports', () => {
  const { manifest, browser } = manifests();
  manifest['app/routes/docs/docs.css'] = { file: 'assets/docs.css' };
  browser.routes.root.css = ['/assets/docs.css'];
  assert.throws(
    () => auditManifestIsolation(manifest, browser),
    /Document asset assets\/docs.css/,
  );
  delete browser.routes.root.css;
  browser.routes.root.imports = ['/assets/docs-page.js'];
  assert.throws(
    () => auditManifestIsolation(manifest, browser),
    /Document source app\/routes\/docs\/docs-page.tsx/,
  );
});

test('rejects a named document helper split out of the route modules', () => {
  const { manifest, browser } = manifests();
  manifest['_docs-copy.js'] = {
    file: 'assets/docs-copy.js',
    name: 'docs-copy',
  };
  manifest['_shared.js'].imports = ['_docs-copy.js'];
  assert.throws(
    () => auditManifestIsolation(manifest, browser),
    /Document source _docs-copy.js/,
  );
});

test('rejects document helpers merged into a generically named eager chunk', () => {
  const { manifest, browser } = manifests();
  const moduleMap: DocsModuleMap = {
    'assets/root.js': ['app/root.tsx', 'app/lib/docs/paths.ts'],
  };
  assert.throws(
    () => auditManifestIsolation(manifest, browser, moduleMap),
    /Document modules app\/lib\/docs\/paths.ts are included in eager asset assets\/root.js for public route routes\/pages\/home\/home/,
  );
});

test('module mapping catches server controllers merged into an ordinary shared chunk', () => {
  const { manifest, browser } = manifests();
  assert.throws(
    () =>
      auditManifestIsolation(manifest, browser, {
        'assets/shared.js': ['app/.server/controllers/docs/docs-copy.ts'],
      }),
    /Document modules app\/\.server\/controllers\/docs\/docs-copy.ts.*assets\/shared.js/,
  );
});

test('fails instead of passing silently when an expected route or dependency is missing', () => {
  const { manifest, browser } = manifests();
  delete browser.routes['routes/pages/post/post'];
  assert.throws(
    () => auditManifestIsolation(manifest, browser),
    /missing public route routes\/pages\/post\/post/,
  );
  manifest['_shared.js'].imports = ['_not-found.js'];
  assert.throws(
    () => staticClosure(manifest, ['app/root.tsx']),
    /missing chunk: _not-found.js/,
  );
});

async function buildFixture(t: TestContext) {
  const directory = await mkdtemp(path.join(tmpdir(), 'boutlet-docs-bundle-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const { manifest, browser } = manifests();
  const write = async (file: string, source: string) => {
    const destination = path.join(directory, file);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, source);
  };
  await write('build/client/.vite/manifest.json', JSON.stringify(manifest));
  await write(
    'build/client/.vite/docs-module-map.json',
    JSON.stringify(
      Object.fromEntries(
        Object.entries(manifest).map(([key, { file }]) => [file, [key]]),
      ),
    ),
  );
  await write(
    'build/client/assets/manifest-fixture.js',
    `window.__reactRouterManifest=${JSON.stringify(browser)};`,
  );
  for (const { file } of Object.values(manifest))
    await write(`build/client/${file}`, 'export {};');
  await write(
    'build/server/index.js',
    `throw new Error(${JSON.stringify(DOCS_SERVER_MARKER)});`,
  );
  for (const locale of ['en', 'ja', 'ko']) {
    await write(
      `app/docs/content/${locale}/overview.md`,
      `# Overview\n\nThis is a distinctive document body in ${locale} with enough words to identify corpus leakage.\n`,
    );
  }
  return { directory, write };
}

test('audits emitted files, translated corpus and the server processor in a production-shaped fixture', async (t) => {
  const { directory } = await buildFixture(t);
  const report = await verifyDocsBundles({ projectDirectory: directory });
  assert.equal(report.markdownDocumentsChecked, 3);
  assert.equal(report.previewIsolation.initialDocsRoutesChecked, 2);
  assert.deepEqual(report.previewIsolation.previewChunks, []);
  assert.equal(report.bodyExcerptsChecked, 3);
  assert.ok(report.clientScriptsChecked > 4);
  assert.equal(report.documentClientChunks.length, 2);
  assert.ok(report.moduleMapChunksChecked > 4);
  assert.ok(
    report.routes.every((route) =>
      route.initialJavaScriptFiles.includes('assets/root.js'),
    ),
  );
  assert.ok(report.routes.every((route) => route.initialJavaScriptBytes > 0));
});

test('rejects corpus bundled anywhere in the client even if no public route imports it', async (t) => {
  const { directory, write } = await buildFixture(t);
  const corpus = await readFile(
    path.join(directory, 'app/docs/content/en/overview.md'),
    'utf8',
  );
  await write(
    'build/client/assets/docs-data.js',
    `export default ${JSON.stringify(corpus)};`,
  );
  await assert.rejects(
    verifyDocsBundles({ projectDirectory: directory }),
    /Markdown document content leaked/,
  );
});

test('rejects the document processor even when it only appears in a docs client chunk', async (t) => {
  const { directory, write } = await buildFixture(t);
  await write(
    'build/client/assets/docs-page.js',
    `throw new Error(${JSON.stringify(DOCS_SERVER_MARKER)});`,
  );
  await assert.rejects(
    verifyDocsBundles({ projectDirectory: directory }),
    /Server-only document processor leaked/,
  );
});

test('requires a current build with the server processor and retained Vite manifest', async (t) => {
  const { directory, write } = await buildFixture(t);
  await write('build/server/index.js', 'export {};');
  await assert.rejects(
    verifyDocsBundles({ projectDirectory: directory }),
    /server build does not contain/,
  );
  await rm(path.join(directory, 'build/client/.vite/manifest.json'));
  await assert.rejects(
    verifyDocsBundles({ projectDirectory: directory }),
    /build.manifest: true/,
  );
});

test('requires the recorded chunk module map and rejects stale or incomplete maps', async (t) => {
  const { directory, write } = await buildFixture(t);
  await write('build/client/.vite/docs-module-map.json', '{}');
  await assert.rejects(
    verifyDocsBundles({ projectDirectory: directory }),
    /module map is missing JavaScript chunk assets\/entry.js/,
  );
  await rm(path.join(directory, 'build/client/.vite/docs-module-map.json'));
  await assert.rejects(
    verifyDocsBundles({ projectDirectory: directory }),
    /Rebuild with the documentation module recorder enabled/,
  );
});

test('production audit reads recorded modules rather than relying on chunk names', async (t) => {
  const { directory, write } = await buildFixture(t);
  const moduleMap = JSON.parse(
    await readFile(
      path.join(directory, 'build/client/.vite/docs-module-map.json'),
      'utf8',
    ),
  );
  moduleMap['assets/root.js'].push('app/lib/docs/locales.ts');
  await write('build/client/.vite/docs-module-map.json', JSON.stringify(moduleMap));
  await assert.rejects(
    verifyDocsBundles({ projectDirectory: directory }),
    /Document modules app\/lib\/docs\/locales.ts.*assets\/root.js/,
  );
});
