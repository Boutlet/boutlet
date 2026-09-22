import assert from 'node:assert/strict';
import { it } from 'node:test';

import { createMemoryRouter } from 'react-router';

import {
  composeChannelSearch,
  isComposeChannelNavigation,
} from './compose-channel-location';
import { ComposeDraftController } from './compose-draft-controller';

it('sets, replaces and removes only channelSlug, including duplicate and encoded values', () => {
  assert.equal(composeChannelSearch('', 'dev-hub'), '?channelSlug=dev-hub');
  assert.equal(
    composeChannelSearch(
      '?source=profile&channelSlug=old&channelSlug=duplicate',
      'ai-frontier',
    ),
    '?source=profile&channelSlug=ai-frontier',
  );
  assert.equal(
    composeChannelSearch('?source=profile&channelSlug=old', null),
    '?source=profile',
  );
  assert.equal(composeChannelSearch('?channelSlug=old', null), '');
  const encoded = composeChannelSearch('', '한글 채널&another=value');
  assert.equal(
    new URLSearchParams(encoded).get('channelSlug'),
    '한글 채널&another=value',
  );
  assert.equal(new URLSearchParams(encoded).size, 1);
});

it('allows channel-only replacement while a dirty editor still blocks actual page exits', async (t) => {
  const router = createMemoryRouter(
    [{ path: '/compose', loader: () => null }, { path: '/' }],
    { initialEntries: ['/', '/compose?source=profile&channelSlug=old'] },
  );
  t.after(() => router.dispose());
  router.getBlocker(
    'editor',
    ({ currentLocation, nextLocation }) =>
      !isComposeChannelNavigation(currentLocation, nextLocation),
  );
  await router.navigate(
    `/compose${composeChannelSearch(router.state.location.search, 'dev-hub')}`,
    { replace: true, preventScrollReset: true },
  );
  assert.equal(router.state.location.search, '?source=profile&channelSlug=dev-hub');
  assert.equal(router.state.historyAction, 'REPLACE');
  assert.equal(router.state.preventScrollReset, true);
  await router.navigate(
    `/compose${composeChannelSearch(router.state.location.search, null)}`,
    { replace: true },
  );
  assert.equal(router.state.location.search, '?source=profile');
  await router.navigate('/');
  assert.equal(router.state.location.pathname, '/compose');
  assert.equal(router.state.blockers.get('editor')?.state, 'blocked');
});

it('does not exempt other compose queries, hashes or post edit pages from the unsaved guard', () => {
  const current = { pathname: '/compose', search: '?channelSlug=one&draft=1', hash: '' };
  assert.equal(
    isComposeChannelNavigation(current, {
      ...current,
      search: '?channelSlug=two&draft=2',
    }),
    false,
  );
  assert.equal(
    isComposeChannelNavigation(current, { ...current, hash: '#elsewhere' }),
    false,
  );
  assert.equal(
    isComposeChannelNavigation(current, { ...current, pathname: '/posts/one/edit' }),
    false,
  );
});

it('saves a changed or cleared destination on the same draft while preserving the newest document', async (t) => {
  const document = (text: string) => [
    { id: 'block', type: 'paragraph', content: [{ type: 'text', text }] },
  ];
  const saves: any[] = [];
  const controller = new ComposeDraftController(
    {
      initialPostId: 'existing-draft',
      initialValue: {
        editorDocument: document('saved'),
        channelId: 'old-channel',
        accessMode: 'FREE',
      },
    },
    {
      save: async (input) => {
        saves.push(input);
        return {
          post: { id: 'existing-draft', type: 'NOTE' },
          draft: { id: 'existing-draft', type: 'NOTE' },
        } as any;
      },
    },
  );
  t.after(controller.deactivate);
  controller.update({
    editorDocument: document('unsaved text'),
    channelId: 'new-channel',
    accessMode: 'FREE',
  });
  await controller.flush();
  controller.update({
    editorDocument: document('newest text'),
    channelId: undefined,
    accessMode: 'FREE',
  });
  await controller.flush();
  assert.equal(saves.length, 2);
  assert.ok(saves.every((save) => save.postId === 'existing-draft'));
  assert.equal(saves[0].channelId, 'new-channel');
  assert.equal(saves[1].channelId, undefined);
  assert.deepEqual(saves[1].editorDocument, document('newest text'));
});
