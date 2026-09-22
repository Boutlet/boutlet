import assert from 'node:assert/strict';
import { it } from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';

import type { ChannelData } from '~/common/types/data.types';

import { ChannelFollowButton } from './channel-follow-button';

function renderMembership(status: string | null, viewerId: string | null = 'viewer') {
  const client = new QueryClient();
  const channel = {
    id: 'channel',
    name: '테스트 채널',
    status: 'ACTIVE',
    joinPolicy: 'OPEN',
    members: status ? [{ role: 'MEMBER', status }] : [],
  } as ChannelData;
  const router = createMemoryRouter(
    [
      {
        id: 'root',
        path: '/',
        element: <ChannelFollowButton channel={channel} onMembershipChange={() => {}} />,
      },
    ],
    {
      hydrationData: {
        loaderData: { root: { user: viewerId ? { id: viewerId } : null, lang: 'ko' } },
      },
    },
  );
  try {
    return renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
  } finally {
    router.dispose();
    client.clear();
  }
}

it('renders active membership as an enabled menu trigger with check and dropdown icons', () => {
  const html = renderMembership('ACTIVE');
  assert.match(html, /가입됨/);
  assert.match(html, /aria-haspopup="menu"/);
  assert.match(html, /lucide-check/);
  assert.match(html, /lucide-chevron-down/);
  assert.doesNotMatch(html, /disabled=""/);
});

it('returns to the join button after leaving and preserves pending and guest states', () => {
  for (const status of ['LEFT', null]) {
    const html = renderMembership(status);
    assert.match(html, /가입하기/);
    assert.doesNotMatch(html, /aria-haspopup="menu"/);
  }
  const pending = renderMembership('PENDING');
  assert.match(pending, /가입 승인 대기/);
  assert.match(pending, /disabled=""/);
  const guest = renderMembership('ACTIVE', null);
  assert.match(guest, /가입하기/);
  assert.doesNotMatch(guest, /가입됨/);
});
