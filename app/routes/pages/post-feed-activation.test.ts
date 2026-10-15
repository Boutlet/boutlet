import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import ts from 'typescript';

function source(path: string) {
  const url = new URL(path, import.meta.url);
  return ts.createSourceFile(
    url.pathname,
    readFileSync(url, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
}

function findNodes<Node extends ts.Node>(
  file: ts.SourceFile,
  predicate: (node: ts.Node) => node is Node,
) {
  const result: Node[] = [];
  const visit = (node: ts.Node) => {
    if (predicate(node)) result.push(node);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return result;
}

function feedAttribute(file: ts.SourceFile, component: string, name: string) {
  const feed = findNodes(
    file,
    (node): node is ts.JsxSelfClosingElement =>
      ts.isJsxSelfClosingElement(node) && node.tagName.getText(file) === component,
  );
  assert.equal(feed.length, 1, `expected one ${component}`);
  const attribute = feed[0].attributes.properties.find(
    (node): node is ts.JsxAttribute =>
      ts.isJsxAttribute(node) && node.name.getText(file) === name,
  );
  assert.ok(attribute, `missing ${name}`);
  assert.ok(attribute.initializer && ts.isJsxExpression(attribute.initializer));
  return attribute.initializer.expression?.getText(file);
}

const feeds = [
  ['./home/home.tsx', 'HomePostsList', 'loaderData.posts'],
  ['./channels/channel-detail.tsx', 'PostFeedList', 'posts'],
  ['./users/user-posts.tsx', 'PostFeedList', 'posts'],
  ['./bookmarks/bookmarks.tsx', 'PostFeedList', 'posts'],
  ['./post/connections/post-connections.tsx', 'PostFeedList', 'posts'],
  ['./explore/components/explore-search-feed.tsx', 'PostFeedList', 'posts ?? undefined'],
] as const;

for (const [path, component, initialPage] of feeds) {
  it(`${path} hands the loader first page to the shared activation refresh`, () => {
    assert.equal(feedAttribute(source(path), component, 'initialPage'), initialPage);
  });
}

it('profile post and pinned lists receive independent loader first pages', () => {
  assert.equal(
    feedAttribute(source('./users/user-posts.tsx'), 'PostFeedList', 'initialPinnedPage'),
    'pins',
  );
});

for (const path of [
  './post/connections/post-connections.tsx',
  './explore/components/explore-search-feed.tsx',
]) {
  it(`${path} keeps its disabled SSR seed observer without a second refresh owner`, () => {
    const file = source(path);
    const observer = findNodes(
      file,
      (node): node is ts.CallExpression =>
        ts.isCallExpression(node) && node.expression.getText(file) === 'useInfiniteQuery',
    );
    assert.equal(observer.length, 1);
    const options = observer[0].arguments[0];
    assert.ok(ts.isObjectLiteralExpression(options));
    const enabled = options.properties.find(
      (node): node is ts.PropertyAssignment =>
        ts.isPropertyAssignment(node) && node.name.getText(file) === 'enabled',
    );
    assert.equal(enabled?.initializer.kind, ts.SyntaxKind.FalseKeyword);
    assert.ok(
      options.properties.some(
        (node) =>
          ts.isPropertyAssignment(node) && node.name.getText(file) === 'initialData',
      ),
    );
    assert.equal(
      findNodes(
        file,
        (node): node is ts.Identifier =>
          ts.isIdentifier(node) &&
          ['dataUpdatedAt', 'refreshedSource', 'refetch'].includes(node.text),
      ).length,
      0,
    );
  });
}

it('connected source access failure still discards the full page and cached source card', () => {
  const file = source('./post/connections/post-connections.tsx');
  const guard = findNodes(
    file,
    (node): node is ts.IfStatement =>
      ts.isIfStatement(node) &&
      node.expression.getText(file) ===
        'query.error instanceof PostConnectionsUnavailableError',
  );
  assert.equal(guard.length, 1);
  assert.ok(ts.isThrowStatement(guard[0].thenStatement));
  assert.equal(guard[0].thenStatement.expression.getText(file), 'query.error');
});

it('Explore trending posts share activation refresh while preserving explicit retry and scope guards', () => {
  const file = source('./explore/components/explore-issues.tsx');
  const shared = source('../../lib/explore/use-explore-posts.ts');
  const subscription = findNodes(
    file,
    (node): node is ts.CallExpression =>
      ts.isCallExpression(node) && node.expression.getText(file) === 'useExplorePosts',
  );
  assert.equal(subscription.length, 1);
  assert.deepEqual(
    subscription[0].arguments.map((node) => node.getText(file)),
    ['scope', "{ section: 'issues', category }", 'page'],
  );
  const refresh = findNodes(
    shared,
    (node): node is ts.CallExpression =>
      ts.isCallExpression(node) &&
      node.expression.getText(shared) === 'usePostListRefresh',
  );
  assert.equal(refresh.length, 1);
  assert.deepEqual(
    refresh[0].arguments.map((node) => node.getText(shared)),
    ['scope', 'filters', 'page ?? undefined', 'page !== null'],
  );
  const observer = findNodes(
    shared,
    (node): node is ts.CallExpression =>
      ts.isCallExpression(node) && node.expression.getText(shared) === 'useInfiniteQuery',
  );
  assert.equal(observer.length, 1);
  const options = observer[0].arguments[0];
  assert.ok(ts.isObjectLiteralExpression(options));
  const staleTime = options.properties.find(
    (node): node is ts.PropertyAssignment =>
      ts.isPropertyAssignment(node) && node.name.getText(shared) === 'staleTime',
  );
  assert.equal(staleTime?.initializer.getText(shared), 'Infinity');
  assert.equal(
    findNodes(
      file,
      (node): node is ts.Identifier =>
        ts.isIdentifier(node) &&
        ['dataUpdatedAt', 'refreshedSource', 'useEffect', 'useRef'].includes(node.text),
    ).length,
    0,
  );
  assert.equal(
    findNodes(
      file,
      (node): node is ts.CallExpression =>
        ts.isCallExpression(node) && node.expression.getText(file) === 'refetch',
    ).length,
    1,
  );
  assert.match(
    file.text,
    /scopeChanged\s*=\s*query\.error instanceof ListScopeChangedError/,
  );
  assert.match(file.text, /scopeChanged\s*\?\s*\[\]/);
  assert.match(
    file.text,
    /onClick=\{scopeChanged \? reload : \(\) => void refetch\(\)\}/,
  );
});
