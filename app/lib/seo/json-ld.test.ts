import assert from 'node:assert/strict';
import test from 'node:test';

import { type PublicUserProfile } from '~/lib/users/user-profile.types';

import { buildPageJsonLd, jsonLdMeta, type JsonLdNode } from './json-ld';
import { buildProfileSeoData } from './profile-seo';

function graphNodes(graph: JsonLdNode) {
  return graph['@graph'] as JsonLdNode[];
}

test('page graph links stable site IDs and keeps entity identity separate from the page', () => {
  const graph = buildPageJsonLd({
    url: 'https://www.boutlet.io/posts/id/en',
    name: 'A post',
    language: 'en',
    mainEntity: { '@id': 'https://www.boutlet.io/posts/id/en#post' },
    nodes: [{ '@id': 'https://www.boutlet.io/posts/id/en#post', '@type': 'Article' }],
  });
  const [organization, website, page, post] = graphNodes(graph);
  assert.equal(organization['@id'], 'https://www.boutlet.io/#organization');
  assert.deepEqual(website.publisher, { '@id': organization['@id'] });
  assert.deepEqual(website.inLanguage, ['en', 'ja', 'ko']);
  assert.deepEqual(page.isPartOf, { '@id': website['@id'] });
  assert.equal(page['@id'], 'https://www.boutlet.io/posts/id/en#webpage');
  assert.deepEqual(page.mainEntity, { '@id': post['@id'] });
  assert.equal(page.inLanguage, 'en');
  assert.equal('description' in page, false);
});

test('JSON-LD meta uses a Router object descriptor and private pages can clear it', () => {
  const graph = buildPageJsonLd({
    url: '/channels',
    name: '</script><script>bad</script>',
  });
  assert.deepEqual(jsonLdMeta(graph), [{ 'script:ld+json': graph }]);
  assert.deepEqual(jsonLdMeta(null), []);
  assert.deepEqual(jsonLdMeta(undefined), []);
});

test('profile metadata and graph share the routed @handle URL and only public fields', () => {
  const author = {
    id: 'user-id',
    displayName: 'Jin',
    handle: 'jin',
    bio: 'Hello!',
    email: 'private@example.com',
  } as unknown as PublicUserProfile;
  const seo = buildProfileSeoData(author, 'en');
  assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/@jin');
  const nodes = graphNodes(seo.jsonLd);
  const page = nodes.find((node) => node['@type'] === 'ProfilePage')!;
  const person = nodes.find((node) => node['@type'] === 'Person')!;
  assert.equal(page.url, seo.canonicalUrl);
  assert.equal(page.name, seo.title);
  assert.equal(page.description, seo.description);
  assert.deepEqual(page.mainEntity, { '@id': person['@id'] });
  assert.equal(person.alternateName, '@jin');
  assert.equal(JSON.stringify(seo.jsonLd).includes('private@example.com'), false);
});

test('Japanese profile metadata uses Japanese UI copy and language', () => {
  const author = {
    id: 'user-id',
    displayName: 'Jin',
    handle: 'jin',
    bio: null,
  } as unknown as PublicUserProfile;
  const seo = buildProfileSeoData(author, 'ja-JP');
  const page = graphNodes(seo.jsonLd).find((node) => node['@type'] === 'ProfilePage')!;

  assert.equal(seo.locale, 'ja');
  assert.match(seo.description, /[ぁ-んァ-ヶ一-龠]/u);
  assert.equal(page.inLanguage, 'ja');
});

test('asset graphs describe their subject without product, offer or live price claims', () => {
  const graph = buildPageJsonLd({
    url: '/markets/BTC',
    name: 'Bitcoin',
    about: { '@type': 'Thing', name: 'Bitcoin', alternateName: 'BTC' },
  });
  const page = graphNodes(graph)[2];
  assert.deepEqual(page.about, {
    '@type': 'Thing',
    name: 'Bitcoin',
    alternateName: 'BTC',
  });
  assert.equal('offers' in page, false);
  assert.equal('price' in page, false);
});

test('public page graph uses the same language-specific URL policy as canonical metadata', () => {
  for (const language of ['en', 'ja', 'ko']) {
    const graph = buildPageJsonLd({
      url: '/explore',
      name: 'Explore',
      language,
      type: 'CollectionPage',
    });
    const [organization, website, page] = graphNodes(graph);
    assert.equal(page.url, `https://www.boutlet.io/${language}/explore`);
    assert.equal(page['@id'], `https://www.boutlet.io/${language}/explore#webpage`);
    assert.equal(page.inLanguage, language);
    assert.equal(organization['@id'], 'https://www.boutlet.io/#organization');
    assert.equal(website['@id'], 'https://www.boutlet.io/#website');
  }
});

test('an explicit public URL governs the graph language and strips URL state', () => {
  const graph = buildPageJsonLd({
    url: '/ko/markets/BTC?q=btc#chart',
    name: 'Bitcoin',
    language: 'en',
  });
  const page = graphNodes(graph)[2];
  assert.equal(page.url, 'https://www.boutlet.io/ko/markets/BTC');
  assert.equal(page.inLanguage, 'ko');
});

test('neutral home graph keeps the root identity while preserving the negotiated UI language', () => {
  for (const language of ['en', 'ja', 'ko']) {
    const graph = buildPageJsonLd({
      url: '/?sort=recent#feed',
      name: 'Home',
      language,
      type: 'CollectionPage',
    });
    const [organization, website, page] = graphNodes(graph);
    assert.equal(page.url, 'https://www.boutlet.io/');
    assert.equal(page['@id'], 'https://www.boutlet.io/#webpage');
    assert.equal(page['@type'], 'CollectionPage');
    assert.equal(page.inLanguage, language);
    assert.equal(organization['@id'], 'https://www.boutlet.io/#organization');
    assert.equal(website['@id'], 'https://www.boutlet.io/#website');
    assert.deepEqual(page.isPartOf, { '@id': website['@id'] });
  }
});

test('explicit locale home graphs keep their own identity and language despite a different UI preference', () => {
  for (const [language, preference] of [
    ['en', 'ko-KR'],
    ['ja', 'en-US'],
    ['ko', 'ja-JP'],
  ]) {
    const graph = buildPageJsonLd({
      url: `/${language}/?sort=recent#feed`,
      name: 'Home',
      language: preference,
      type: 'CollectionPage',
    });
    const [organization, website, page] = graphNodes(graph);
    assert.equal(page.url, `https://www.boutlet.io/${language}`);
    assert.equal(page['@id'], `https://www.boutlet.io/${language}#webpage`);
    assert.equal(page.inLanguage, language);
    assert.equal(organization['@id'], 'https://www.boutlet.io/#organization');
    assert.equal(website['@id'], 'https://www.boutlet.io/#website');
    assert.deepEqual(page.isPartOf, { '@id': website['@id'] });
  }
});
