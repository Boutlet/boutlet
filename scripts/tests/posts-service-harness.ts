/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { runInThisContext } from 'node:vm';

import ts from 'typescript';

type RecordValue = Record<string, any>;
type Query = {
  where?: RecordValue;
  orderBy?: RecordValue[];
  take?: number;
  select?: RecordValue;
};

/** A deliberately bounded Prisma fixture interpreter; unsupported operators fail. */
function matches(value: any, condition: any): boolean {
  if (condition instanceof Date) return +value === +condition;
  if (condition === null || typeof condition !== 'object') return value === condition;
  return Object.entries(condition).every(([key, expected]: [string, any]) => {
    switch (key) {
      case 'AND':
        return (Array.isArray(expected) ? expected : [expected]).every((part) =>
          matches(value, part),
        );
      case 'OR':
        return expected.some((part: any) => matches(value, part));
      case 'NOT':
        return !matches(value, expected);
      case 'not':
        return !matches(value, expected);
      case 'in':
        return expected.includes(value);
      case 'notIn':
        return !expected.includes(value);
      case 'lt':
        return value < expected;
      case 'lte':
        return value <= expected;
      case 'gt':
        return value > expected;
      case 'gte':
        return value >= expected;
      case 'is':
        return matches(value, expected);
      case 'some':
        return value.some((item: any) => matches(item, expected));
      case 'none':
        return !value.some((item: any) => matches(item, expected));
      default:
        assert.ok(
          value != null && key in value,
          `Fixture does not support field/operator: ${key}`,
        );
        return matches(value[key], expected);
    }
  });
}

function project(row: RecordValue, select?: RecordValue): RecordValue {
  if (!select) return row;
  return Object.fromEntries(
    Object.entries(select).flatMap(([key, spec]) => {
      if (!spec || !(key in row)) return [];
      const value = row[key];
      if (spec === true || value == null) return [[key, value]];
      return [
        [
          key,
          Array.isArray(value)
            ? value
                .filter((item) => !spec.where || matches(item, spec.where))
                .map((item) => project(item, spec.select))
            : project(value, spec.select),
        ],
      ];
    }),
  );
}

export function fixturePosts(): RecordValue[] {
  return Array.from({ length: 67 }, (_, index) => {
    const authorId =
      index % 7 === 0 ? 'blocked-author' : index % 11 === 0 ? null : 'author';
    const channelId = index % 13 === 0 ? 'private-channel' : null;
    return {
      id: `post-${String(index).padStart(3, '0')}`,
      authorId,
      author: authorId
        ? {
            id: authorId,
            blockedBy: authorId === 'blocked-author' ? [{ blockerId: 'viewer' }] : [],
          }
        : null,
      channelId,
      channel: channelId ? { id: channelId, visibility: 'PRIVATE' } : null,
      type: index === 2 ? 'PORTFOLIO' : 'POST',
      status: index === 3 ? 'DRAFT' : 'PUBLISHED',
      visibility: 'PUBLIC',
      accessMode: 'FREE',
      publishedAt: new Date(Date.UTC(2026, 0, 20) - Math.floor(index / 12) * 1000),
      createdAt: new Date(Date.UTC(2026, 0, 1) + Math.floor(index / 4) * 1000),
      deletedAt: null,
      document: { structure: { blocks: [] } },
      paywalls: [],
      reactions: [],
      bookmarks: [],
    };
  }).reverse(); // Deliberately not stored in query order.
}

/**
 * Execute each repository's real service, filters, selections, cursor and search
 * code against fixture delegates. Imports that can initialize DB/network clients
 * are replaced explicitly; unrecognized imports fail closed. No production code
 * imports its sibling repository, and no database credentials are needed.
 */
export function loadPostsService(repository: string, kind: 'web' | 'server') {
  const sourceRoot = path.join(repository, kind === 'web' ? 'app' : 'src');
  const serviceRoot = path.join(sourceRoot, kind === 'web' ? '.server' : '');
  const localRequire = createRequire(path.join(repository, 'package.json'));
  const captured: Array<{ model: string; query: Query }> = [];
  const rows = fixturePosts();
  const database = {
    post: {
      async findMany(query: Query) {
        captured.push({ model: 'post', query });
        return rows
          .filter((row) => !query.where || matches(row, query.where))
          .sort((left, right) => {
            for (const entry of query.orderBy ?? []) {
              const [field, direction] = Object.entries(entry)[0];
              if (+left[field] === +right[field] || left[field] === right[field])
                continue;
              return (
                (left[field] < right[field] ? -1 : 1) * (direction === 'desc' ? -1 : 1)
              );
            }
            return 0;
          })
          .slice(0, query.take)
          .map((row) => project(row, query.select));
      },
    },
    channelMember: {
      async findMany(query: Query) {
        captured.push({ model: 'channelMember', query });
        return query.where?.userId === 'member' ? [{ channelId: 'private-channel' }] : [];
      },
    },
    postPaywall: {
      async findMany(query: Query) {
        captured.push({ model: 'postPaywall', query });
        return [];
      },
    },
  };
  const modules = new Map<string, any>();
  const allowed = new Set([
    'posts-list.service.ts',
    'search.ts',
    'cursor.ts',
    'constants.ts',
    'build-blocked-author-filter.ts',
    'build-channel-post-access-filter.ts',
    'build-accessible-post-paywall-filter.ts',
    'post-response-select.ts',
    'post-paywall-select.ts',
    'build-post-paywall-bundle.ts',
    'collect-file-ids.ts',
    'collect-link-preview-ids.ts',
    'paywall-free-unlock.ts',
  ]);
  function load(filename: string): any {
    const base = path.basename(filename);
    if (base === 'prisma.ts')
      return { prisma: kind === 'web' ? database : () => database };
    if (base === 'exceptions.ts')
      return {
        InvalidException: Error,
        ForbiddenException: Error,
        NotFoundException: Error,
      };
    if (base === 'channels.service.ts' || base === 'channels-list.service.ts')
      return { channelPreviewSelect: {} };
    if (base === 'user.service.ts') return { userPreviewSelect: {} };
    if (base === 'build-signed-files-by-id.ts')
      return { buildSignedFilesById: async () => ({}) };
    if (base === 'build-link-previews-by-id.ts')
      return { fetchLinkPreviewsByIds: async () => ({}) };
    if (base === 'build-code-htmls.ts')
      return {
        parsePostDocumentStructure: (value: unknown) => value,
        buildMergedCodeHtmlsByDocuments: async () => ({}),
      };
    assert.ok(allowed.has(base), `Unexpected service dependency: ${filename}`);
    if (modules.has(filename)) return modules.get(filename);
    const module = { exports: {} };
    modules.set(filename, module.exports);
    const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
      fileName: filename,
    });
    const wrapper = runInThisContext(
      `(function(require, module, exports) {\n${outputText}\n})`,
      { filename },
    );
    wrapper(
      (specifier: string) => {
        if (specifier === '@prisma/client' || specifier === 'node:buffer')
          return localRequire(specifier);
        const resolved = specifier.startsWith('~/')
          ? path.join(sourceRoot, specifier.slice(2))
          : path.resolve(path.dirname(filename), specifier);
        return load(`${resolved}.ts`);
      },
      module,
      module.exports,
    );
    return module.exports;
  }
  const service = load(path.join(serviceRoot, 'services/posts/posts-list.service.ts'));
  return {
    search: service.searchPostsList as (args: RecordValue) => Promise<RecordValue>,
    captured,
    rows,
  };
}
