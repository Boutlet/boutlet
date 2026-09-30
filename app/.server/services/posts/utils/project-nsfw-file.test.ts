import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import ts from 'typescript';

import { projectNsfwFile } from '../../files/nsfw-response';

const domain = 'https://media.example';
const row = (nsfwStatus: string | null = 'BLOCKED') => ({
  id: 'image',
  mimeType: 'image/png',
  nsfwStatus,
  publicUrl: `${domain}/protected/original.png`,
  blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj',
  width: 800,
  height: 600,
  dominantColorHex: '#445566',
  renderCache: {
    version: 1,
    original: { key: 'protected/original.png', url: `${domain}/protected/original.png` },
    imageVariants: {
      small: { key: 'protected/small.png', url: `${domain}/protected/small.png` },
    },
    thumbnails: {
      sm: { key: 'protected/thumb.png', url: `${domain}/protected/thumb.png` },
    },
    preview: { key: 'protected/preview.png', url: `${domain}/protected/preview.png` },
  },
});

// Test the real loader and signer with isolated DB/AWS dependencies.
function load(relative: string, mocks: Record<string, unknown>) {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL(relative, import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const module = { exports: {} as Record<string, any> };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), `Unexpected dependency: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return module.exports;
}

function signer() {
  const calls: Array<{ url: string; ttlSeconds: number }> = [];
  const module = load('./sign-protected-files-by-id.ts', {
    '~/.server/lib/aws/sign-url': {
      signCfUrl: async (url: string, ttlSeconds: number) => {
        calls.push({ url, ttlSeconds });
        return `${url}?signed`;
      },
    },
    '~/.server/lib/utils': { env: () => domain },
    '../../files/nsfw-response': { projectNsfwFile },
  });
  return { signProtectedFilesById: module.signProtectedFilesById, calls };
}

describe('local NSFW file responses', () => {
  it('removes every nested address while retaining the ID and preview metadata', () => {
    const input = {
      ...row(),
      nsfwScanResult: { private: true },
      nsfwScanError: 'internal detail',
      extra: [{ signedUrl: 'signed', sourceKey: 'source', label: 'retained' }],
    };
    const before = structuredClone(input);
    const result = projectNsfwFile(input);
    assert.equal(result.id, input.id);
    assert.equal(result.publicUrl, null);
    assert.equal((result as any).blockedReason, 'NSFW');
    assert.equal((result.renderCache as any).nsfwStatus, 'BLOCKED');
    assert.equal((result.renderCache as any).blockedReason, 'NSFW');
    assert.deepEqual(result.renderCache.original, {
      key: null,
      url: null,
      blurhash: input.blurhash,
      width: 800,
      height: 600,
      dominantColorHex: '#445566',
    });
    assert.deepEqual(result.renderCache.imageVariants.small, { key: null, url: null });
    assert.deepEqual(result.renderCache.thumbnails.sm, { key: null, url: null });
    assert.deepEqual(result.renderCache.preview, { key: null, url: null });
    assert.deepEqual(result.extra, [
      { signedUrl: null, sourceKey: null, label: 'retained' },
    ]);
    assert.equal(result.nsfwScanResult, null);
    assert.equal(result.nsfwScanError, null);
    assert.deepEqual(input, before);
  });

  it('creates a placeholder cache when derivatives are not ready', () => {
    const input = { ...row(), renderCache: null };
    const result = projectNsfwFile(input);
    assert.deepEqual(result.renderCache, {
      version: 1,
      nsfwStatus: 'BLOCKED',
      blockedReason: 'NSFW',
      original: {
        key: null,
        url: null,
        blurhash: input.blurhash,
        width: 800,
        height: 600,
        dominantColorHex: '#445566',
      },
    });
  });

  it('preserves existing original preview metadata and leaves other verdicts untouched', () => {
    const input = row();
    Object.assign(input.renderCache.original, {
      blurhash: 'cached',
      width: 400,
      height: 300,
    });
    const original = projectNsfwFile(input).renderCache.original as Record<
      string,
      unknown
    >;
    assert.equal(original.blurhash, 'cached');
    assert.equal(original.width, 400);
    assert.equal(original.height, 300);
    for (const status of ['PENDING', 'ALLOWED', 'REVIEW', 'FAILED', null]) {
      const allowed = row(status);
      assert.equal(projectNsfwFile(allowed), allowed);
    }
  });

  it('does not request any signatures for a blocked file', async () => {
    const { signProtectedFilesById, calls } = signer();
    const input = row();
    const result = await signProtectedFilesById({ image: input });
    assert.deepEqual(calls, []);
    assert.deepEqual(result.image, projectNsfwFile(input));
    assert.equal(input.publicUrl, `${domain}/protected/original.png`);
  });

  it('keeps signing permitted protected files with the requested TTL', async () => {
    const { signProtectedFilesById, calls } = signer();
    const input = row('PENDING');
    const result = await signProtectedFilesById({ image: input }, 90);
    assert.equal(calls.length, 5);
    assert.ok(calls.every((call) => call.ttlSeconds === 90));
    assert.equal(result.image.nsfwStatus, 'PENDING');
    assert.equal(result.image.publicUrl, `${input.publicUrl}?signed`);
    assert.equal(
      result.image.renderCache.original.url,
      `${input.renderCache.original.url}?signed`,
    );
    assert.equal(input.publicUrl, `${domain}/protected/original.png`);
  });

  it('loads the current verdict and placeholder metadata before projecting local loader files', async () => {
    const { signProtectedFilesById, calls } = signer();
    const input = row();
    const module = load('./build-signed-files-by-id.ts', {
      '~/.server/db/prisma/prisma': {
        prisma: {
          userFile: {
            findMany: async (query: any) => {
              assert.deepEqual(query.where, { id: { in: ['image'] }, deletedAt: null });
              for (const name of [
                'nsfwStatus',
                'blurhash',
                'width',
                'height',
                'dominantColorHex',
              ]) {
                assert.equal(
                  query.select[name],
                  true,
                  `${name} must survive the local query`,
                );
              }
              return [input];
            },
          },
        },
      },
      './sign-protected-files-by-id': { signProtectedFilesById },
    });
    const result = await module.buildSignedFilesById(['image']);
    assert.deepEqual(result.image, projectNsfwFile(input));
    assert.deepEqual(calls, []);
  });
});
