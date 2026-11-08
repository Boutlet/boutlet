import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  EDITOR_EXAMPLE_IDS,
  EDITOR_EXAMPLE_LOCALES,
  editorExampleFixtureHash,
  type EditorExampleMarkdownSnapshot,
  getEditorExampleFixture,
} from '../app/.server/services/docs/editor-examples';

const projectDirectory = dirname(dirname(fileURLToPath(import.meta.url)));
const outputPath = join(
  projectDirectory,
  'app/.server/services/docs/editor-examples.generated.json',
);

export const DEFAULT_EDITOR_EXAMPLE_SERVER_DIRECTORY = resolve(
  projectDirectory,
  '../server',
);

const converterSources = [
  'src/services/posts/utils/post-document-derived.ts',
  'src/services/posts/utils/post-markdown-files.ts',
  'src/services/posts/utils/post-markdown-blocks.ts',
  'src/services/posts/schema/post-editor-schema.ts',
  'src/services/posts/utils/post-markdown-paywall.ts',
] as const;

/** Calls Server's actual converter, public paywall renderer and file resolver. */
export function buildEditorExampleMarkdownSnapshot(
  serverDirectory = DEFAULT_EDITOR_EXAMPLE_SERVER_DIRECTORY,
): EditorExampleMarkdownSnapshot {
  const server = resolve(serverDirectory);
  const loaderPath = join(server, 'node_modules/tsx/dist/loader.mjs');
  if (
    !existsSync(loaderPath) ||
    !converterSources.every((source) => existsSync(join(server, source)))
  ) {
    throw new Error(
      `The matching Server checkout and its installed dependencies are required at ${server}. Pass --server-dir /path/to/server.`,
    );
  }
  const fixtures = EDITOR_EXAMPLE_LOCALES.flatMap((locale) =>
    EDITOR_EXAMPLE_IDS.map((id) => ({
      key: `${locale}/${id}`,
      fixture: getEditorExampleFixture(locale, id),
    })),
  );
  // Run under Server's tsconfig so its ~ aliases and dependencies resolve exactly
  // as they do for stored posts. These imports do not initialize or query Prisma.
  const program = `
    import { readFileSync } from 'node:fs';
    import { pathToFileURL } from 'node:url';
    const load = async (path) => {
      const module = await import(pathToFileURL(path).href);
      return { ...(module.default ?? {}), ...module };
    };
    const derived = await load(${JSON.stringify(join(server, converterSources[0]))});
    const files = await load(${JSON.stringify(join(server, converterSources[1]))});
    const schema = await load(${JSON.stringify(join(server, converterSources[3]))});
    const paywalls = await load(${JSON.stringify(join(server, converterSources[4]))});
    const fixtures = JSON.parse(readFileSync(0, 'utf8'));
    const output = fixtures.map(({ key, fixture }) => {
      const document = schema.postDocumentV1Schema.parse(fixture.document);
      let markdown = files.replaceMarkdownFilePlaceholders(
        derived.postDocumentToMarkdown(document),
        fixture.assets.filesById ?? {},
      );
      const preview = fixture.paywallPreview;
      if (preview) {
        schema.postDocumentV1Schema.parse(preview.unlockedDocument);
        const thumbnail = Object.values(fixture.assets.filesById ?? {}).find(
          (file) => file.publicUrl === preview.thumbnailUrl,
        );
        if (preview.thumbnailUrl && !thumbnail) {
          throw new Error('Missing public paywall thumbnail: ' + key);
        }
        // External paywall configuration is deliberately synthetic. In particular,
        // this is not a valid payment destination or a production access endpoint.
        const locked = {
          id: preview.id,
          postId: preview.id,
          key: preview.key,
          scope: 'BLOCK',
          title: preview.title,
          description: preview.description,
          preview: preview.structurePreview,
          thumbnailFileId: thumbnail?.id ?? null,
          limitedSaleEnabled: false,
          maxSupply: null,
          saleEndsAt: null,
          reserveSeconds: 0,
          freeUnlockEnabled: false,
          freeUnlockDelaySec: null,
          freeUnlockAt: null,
          blockCount: preview.unlockedDocument.blocks.length,
          purchaseCount: 0,
          lastPurchasedAt: null,
          options: preview.options.map((option) => ({
            ...option,
            paywallId: preview.id,
            label: null,
            tokenAddress: null,
            payTo: 'SANDBOX_ONLY_DO_NOT_PAY',
            settlementMethod: 'x402',
            isActive: true,
          })),
        };
        markdown = paywalls.replacePaywallPlaceholders({
          markdown,
          paywallsByKey: {},
          lockedPaywallsByKey: { [preview.key]: locked },
          filesById: fixture.assets.filesById ?? {},
          baseUrl: 'https://example.invalid',
        });
      }
      if (/file:docs-/.test(markdown)) throw new Error('Unresolved example file: ' + key);
      return { key, markdown };
    });
    process.stdout.write(JSON.stringify(output));
  `;
  const result = spawnSync(
    process.execPath,
    ['--import', pathToFileURL(loaderPath).href, '--input-type=module', '-e', program],
    {
      cwd: server,
      env: { ...process.env, TSX_TSCONFIG_PATH: join(server, 'tsconfig.json') },
      input: JSON.stringify(fixtures),
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(
      `Server Markdown generation failed:\n${result.stderr || result.stdout}`,
    );
  }
  const converted = JSON.parse(result.stdout) as Array<{
    key: string;
    markdown: string;
  }>;
  const markdownByKey = new Map(converted.map((entry) => [entry.key, entry.markdown]));
  const sourceHash = createHash('sha256');
  for (const source of converterSources) {
    sourceHash
      .update(source)
      .update('\0')
      .update(readFileSync(join(server, source)))
      .update('\0');
  }
  return {
    version: 1,
    converter: {
      sourceHash: sourceHash.digest('hex'),
      sources: [...converterSources],
    },
    entries: Object.fromEntries(
      fixtures.map(({ key, fixture }) => {
        const markdown = markdownByKey.get(key);
        if (typeof markdown !== 'string')
          throw new Error(`Missing converted example: ${key}`);
        return [key, { fixtureHash: editorExampleFixtureHash(fixture), markdown }];
      }),
    ),
  };
}

function run() {
  const args = process.argv.slice(2);
  const serverArgument = args.indexOf('--server-dir');
  const serverDirectory = serverArgument >= 0 ? args[serverArgument + 1] : undefined;
  if (serverArgument >= 0 && (!serverDirectory || serverDirectory.startsWith('--'))) {
    throw new Error('--server-dir requires a Server checkout path.');
  }
  const snapshot = buildEditorExampleMarkdownSnapshot(serverDirectory);
  const serialized = `${JSON.stringify(snapshot, null, 2)}\n`;
  if (args.includes('--check')) {
    if (readFileSync(outputPath, 'utf8') !== serialized) {
      throw new Error(
        'Editor example Markdown differs from Server. Run yarn docs:examples:generate.',
      );
    }
    console.info(
      `Validated ${Object.keys(snapshot.entries).length} editor examples against Server's canonical Markdown converter.`,
    );
    return;
  }
  writeFileSync(outputPath, serialized);
  console.info(
    `Generated ${Object.keys(snapshot.entries).length} canonical editor examples.`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
