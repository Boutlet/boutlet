/// <reference types="node" />
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type ViteChunk = {
  file: string;
  src?: string;
  name?: string;
  imports?: string[];
  dynamicImports?: string[];
  css?: string[];
};

export type ViteManifest = Record<string, ViteChunk>;
export type DocsModuleMap = Record<string, string[]>;

type BrowserAsset = { module: string; imports?: string[]; css?: string[] };
type BrowserRoute = BrowserAsset & { id: string; parentId?: string };
export type BrowserManifest = {
  entry: BrowserAsset;
  routes: Record<string, BrowserRoute>;
};

export type DocsBundleAuditOptions = {
  projectDirectory?: string;
  clientDirectory?: string;
  serverDirectory?: string;
  contentDirectory?: string;
};

export const DOCS_SERVER_MARKER = 'Missing docs metadata:';
const publicRouteIds = [
  'routes/pages/home/home',
  'routes/pages/post/post',
  'routes/pages/channels/channels',
  'routes/pages/channels/channel-detail',
];
const docsSourcePattern =
  /(?:^|\/)app\/(?:routes\/docs|lib\/docs|docs\/content|\.server\/(?:services|controllers)\/docs)(?:\/|\.|$)/;
const docsChunkNamePattern = /^docs(?:-|$)/;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const assetFile = (url: string) => url.replace(/^\//, '').split('?')[0];

/** Vite's `imports` are eagerly loaded; `dynamicImports` are deliberately excluded. */
export function staticClosure(manifest: ViteManifest, entryKeys: string[]): Set<string> {
  const closure = new Set<string>();
  const visit = (key: string) => {
    if (closure.has(key)) return;
    const chunk = manifest[key];
    assert(chunk, `Vite manifest references a missing chunk: ${key}`);
    closure.add(key);
    for (const dependency of chunk.imports ?? []) visit(dependency);
  };
  entryKeys.forEach(visit);
  return closure;
}

/** Include the browser entry and every matching layout, as React Router does. */
export function auditManifestIsolation(
  manifest: ViteManifest,
  browserManifest: BrowserManifest,
  moduleMap: DocsModuleMap = {},
) {
  const fileToKey = new Map(
    Object.entries(manifest).map(([key, chunk]) => [chunk.file, key]),
  );
  const keyForModule = (url: string) => {
    const key = fileToKey.get(assetFile(url));
    assert(key, `No Vite manifest entry for React Router module ${url}`);
    return key;
  };
  const docsRoutes = Object.values(browserManifest.routes).filter((route) =>
    route.id.startsWith('routes/docs/'),
  );
  assert(docsRoutes.length > 0, 'The production build contains no document routes.');
  const docsModuleFiles = new Set(docsRoutes.map((route) => assetFile(route.module)));
  const docsSourceKeys = new Set(
    Object.entries(manifest)
      .filter(
        ([key, chunk]) =>
          docsSourcePattern.test(key) ||
          docsSourcePattern.test(chunk.src ?? '') ||
          docsChunkNamePattern.test(chunk.name ?? ''),
      )
      .map(([key]) => key),
  );

  const routes = publicRouteIds.map((routeId) => {
    let route = browserManifest.routes[routeId];
    assert(route, `The production manifest is missing public route ${routeId}.`);
    const entries = [keyForModule(browserManifest.entry.module)];
    const eagerFiles = new Set<string>([
      ...(browserManifest.entry.imports?.map(assetFile) ?? []),
      ...(browserManifest.entry.css?.map(assetFile) ?? []),
    ]);
    for (const url of browserManifest.entry.imports ?? []) {
      entries.push(keyForModule(url));
    }
    const seenParents = new Set<string>();
    while (route) {
      assert(!seenParents.has(route.id), `Cyclic route ancestry at ${route.id}`);
      seenParents.add(route.id);
      entries.push(keyForModule(route.module));
      for (const url of route.imports ?? []) entries.push(keyForModule(url));
      for (const url of [...(route.imports ?? []), ...(route.css ?? [])]) {
        eagerFiles.add(assetFile(url));
      }
      if (!route.parentId) break;
      const parent = browserManifest.routes[route.parentId];
      assert(parent, `Missing parent ${route.parentId} of ${route.id}`);
      route = parent;
    }
    const closure = staticClosure(manifest, entries);
    for (const key of closure) {
      const chunk = manifest[key];
      eagerFiles.add(chunk.file);
      chunk.css?.forEach((css) => eagerFiles.add(css));
      assert(
        !docsSourceKeys.has(key),
        `Document source ${key} is eagerly imported by public route ${routeId}.`,
      );
    }
    for (const file of eagerFiles) {
      const documentSources = (moduleMap[file] ?? []).filter((moduleId) =>
        docsSourcePattern.test(moduleId),
      );
      assert(
        documentSources.length === 0,
        `Document modules ${documentSources.join(', ')} are included in eager asset ${file} for public route ${routeId}.`,
      );
      assert(
        !docsModuleFiles.has(file),
        `Document route module ${file} is eagerly loaded by public route ${routeId}.`,
      );
      const key = fileToKey.get(file);
      assert(
        !key || !docsSourceKeys.has(key),
        `Document asset ${file} is eagerly loaded by public route ${routeId}.`,
      );
    }
    return { routeId, files: [...eagerFiles].sort() };
  });
  return { docsRouteCount: docsRoutes.length, routes };
}

/** Ordinary docs stay lightweight; only example pages load the post renderer. */
export function auditDocsPreviewIsolation(
  manifest: ViteManifest,
  browserManifest: BrowserManifest,
  moduleMap: DocsModuleMap = {},
) {
  const fileToKey = new Map(
    Object.entries(manifest).map(([key, chunk]) => [chunk.file, key]),
  );
  const previewPattern =
    /(?:^|\/)app\/routes\/docs\/components\/docs-post-example\.[cm]?[jt]sx?(?:\?|$)/;
  const rendererPattern =
    /(?:^|\/)app\/components\/domain\/post\/renderer\/post-document-renderer\.[cm]?[jt]sx?(?:\?|$)/;
  const editorPattern = /(?:^|\/)app\/components\/domain\/post\/editor(?:\/|\.|$)/;
  const sourcesFor = (key: string) => {
    const chunk = manifest[key];
    return [key, chunk.src ?? '', ...(moduleMap[chunk.file] ?? [])];
  };
  const keyForModule = (url: string) => {
    const key = fileToKey.get(assetFile(url));
    assert(key, `No Vite manifest entry for React Router module ${url}`);
    return key;
  };
  const docsRoutes = Object.values(browserManifest.routes).filter((route) =>
    route.id.startsWith('routes/docs/'),
  );

  for (const initialRoute of docsRoutes) {
    const entries = [keyForModule(browserManifest.entry.module)];
    for (const url of browserManifest.entry.imports ?? []) {
      entries.push(keyForModule(url));
    }
    const seenParents = new Set<string>();
    let route: BrowserRoute | undefined = initialRoute;
    while (route) {
      assert(!seenParents.has(route.id), `Cyclic route ancestry at ${route.id}`);
      seenParents.add(route.id);
      entries.push(keyForModule(route.module));
      for (const url of route.imports ?? []) entries.push(keyForModule(url));
      if (!route.parentId) break;
      const parent = browserManifest.routes[route.parentId];
      assert(parent, `Missing parent ${route.parentId} of ${route.id}`);
      route = parent;
    }
    for (const key of staticClosure(manifest, entries)) {
      for (const source of sourcesFor(key)) {
        assert(
          !previewPattern.test(source) && !rendererPattern.test(source),
          `Post example renderer ${source} is eagerly loaded by document route ${initialRoute.id}; keep examples behind a dynamic import.`,
        );
        assert(
          !editorPattern.test(source),
          `Post editor module ${source} is eagerly loaded by document route ${initialRoute.id}.`,
        );
      }
    }
  }

  const previewKeys = Object.keys(manifest).filter((key) =>
    sourcesFor(key).some((source) => previewPattern.test(source)),
  );
  const previewClosure = staticClosure(manifest, previewKeys);
  for (const key of previewClosure) {
    for (const source of sourcesFor(key)) {
      assert(
        !editorPattern.test(source),
        `Post editor module ${source} is imported by a document post example; use the read-only post renderer.`,
      );
    }
  }
  return {
    initialDocsRoutesChecked: docsRoutes.length,
    previewChunks: previewKeys.map((key) => manifest[key].file).sort(),
    previewJavaScriptFiles: [...previewClosure]
      .map((key) => manifest[key].file)
      .filter((file) => file.endsWith('.js'))
      .sort(),
  };
}

async function filesIn(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const file = path.join(directory, entry.name);
      return entry.isDirectory() ? filesIn(file) : [file];
    }),
  );
  return nested.flat();
}

function sourceMarkers(markdown: string): string[] {
  // Whole content must never be a JS asset. Excerpts also catch transformed/inlined data.
  return markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 40 && !/^(?:[#<|`]|[-*+]\s|\d+\.)/.test(line))
    .slice(0, 3)
    .map((line) => line.slice(0, 100));
}

export async function verifyDocsBundles(options: DocsBundleAuditOptions = {}) {
  const projectDirectory = path.resolve(options.projectDirectory ?? process.cwd());
  const clientDirectory =
    options.clientDirectory ?? path.join(projectDirectory, 'build/client');
  const serverDirectory =
    options.serverDirectory ?? path.join(projectDirectory, 'build/server');
  const contentDirectory =
    options.contentDirectory ?? path.join(projectDirectory, 'app/docs/content');
  const manifestPath = path.join(clientDirectory, '.vite/manifest.json');
  const moduleMapPath = path.join(clientDirectory, '.vite/docs-module-map.json');
  let manifest: ViteManifest;
  try {
    manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  } catch (cause) {
    throw new Error(
      `Cannot read ${manifestPath}. Run a production build with Vite build.manifest: true first.`,
      { cause },
    );
  }
  let moduleMap: DocsModuleMap;
  try {
    moduleMap = JSON.parse(await readFile(moduleMapPath, 'utf8'));
  } catch (cause) {
    throw new Error(
      `Cannot read ${moduleMapPath}. Rebuild with the documentation module recorder enabled.`,
      { cause },
    );
  }
  assert(
    moduleMap &&
      typeof moduleMap === 'object' &&
      !Array.isArray(moduleMap) &&
      Object.values(moduleMap).every(
        (modules) =>
          Array.isArray(modules) && modules.every((id) => typeof id === 'string'),
      ),
    `Invalid document module map at ${moduleMapPath}.`,
  );
  for (const { file } of Object.values(manifest)) {
    assert(
      !file.endsWith('.js') || Object.hasOwn(moduleMap, file),
      `The document module map is missing JavaScript chunk ${file}; rebuild the production output.`,
    );
  }
  const clientFiles = await filesIn(clientDirectory);
  const browserManifestFiles = clientFiles.filter((file) =>
    /(?:^|\/)manifest-[^/]+\.js$/.test(file),
  );
  assert(
    browserManifestFiles.length === 1,
    `Expected one React Router browser manifest, found ${browserManifestFiles.length}. Clean and rebuild the output.`,
  );
  const manifestSource = await readFile(browserManifestFiles[0], 'utf8');
  const prefix = 'window.__reactRouterManifest=';
  assert(
    manifestSource.startsWith(prefix),
    'Unexpected React Router browser manifest format.',
  );
  const browserManifest: BrowserManifest = JSON.parse(
    manifestSource.slice(prefix.length).replace(/;\s*$/, ''),
  );
  const isolation = auditManifestIsolation(manifest, browserManifest, moduleMap);
  const previewIsolation = auditDocsPreviewIsolation(
    manifest,
    browserManifest,
    moduleMap,
  );
  const documentClientChunks = Object.entries(moduleMap)
    .map(([file, modules]) => ({
      file,
      modules: modules.filter((id) => docsSourcePattern.test(id)),
    }))
    .filter(({ modules }) => modules.length > 0);
  assert(
    documentClientChunks.length > 0,
    'The module map contains no document client modules; rebuild the production output.',
  );
  const clientScripts = await Promise.all(
    clientFiles
      .filter((file) => file.endsWith('.js'))
      .map(async (file) => ({ file, source: await readFile(file, 'utf8') })),
  );
  const markdownFiles = (await filesIn(contentDirectory)).filter((file) =>
    file.endsWith('.md'),
  );
  assert(
    markdownFiles.length >= 3,
    'Expected at least three translated Markdown documents.',
  );
  const markers = (
    await Promise.all(
      markdownFiles.map(async (file) => {
        const values = sourceMarkers(await readFile(file, 'utf8'));
        assert(values.length > 0, `No document body excerpt found in ${file}.`);
        return values;
      }),
    )
  ).flat();
  for (const { file, source } of clientScripts) {
    assert(
      !source.includes(DOCS_SERVER_MARKER),
      `Server-only document processor leaked into ${file}.`,
    );
    for (const marker of markers) {
      const escapedMarker = JSON.stringify(marker).slice(1, -1);
      assert(
        !source.includes(marker) && !source.includes(escapedMarker),
        `Markdown document content leaked into client asset ${file}: ${marker}`,
      );
    }
  }
  const serverScripts = await Promise.all(
    (await filesIn(serverDirectory))
      .filter((file) => file.endsWith('.js'))
      .map((file) => readFile(file, 'utf8')),
  );
  assert(
    serverScripts.some((source) => source.includes(DOCS_SERVER_MARKER)),
    'The server build does not contain the document processor marker; verify the production build is current.',
  );
  const routes = await Promise.all(
    isolation.routes.map(async (route) => ({
      routeId: route.routeId,
      initialFiles: route.files.length,
      initialJavaScriptFiles: route.files.filter((file) => file.endsWith('.js')),
      initialJavaScriptBytes: (
        await Promise.all(
          route.files
            .filter((file) => file.endsWith('.js'))
            .map(async (file) => (await stat(path.join(clientDirectory, file))).size),
        )
      ).reduce((total, size) => total + size, 0),
    })),
  );
  return {
    docsRouteCount: isolation.docsRouteCount,
    previewIsolation,
    moduleMapChunksChecked: Object.keys(moduleMap).length,
    documentClientChunks,
    markdownDocumentsChecked: markdownFiles.length,
    clientScriptsChecked: clientScripts.length,
    bodyExcerptsChecked: markers.length,
    routes,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  verifyDocsBundles()
    .then((report) => {
      console.info('Document bundle isolation passed.');
      console.info(JSON.stringify(report, null, 2));
    })
    .catch((error: Error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
