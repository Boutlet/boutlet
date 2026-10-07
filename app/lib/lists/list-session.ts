import { isServer, type QueryClient } from '@tanstack/react-query';

import { resetPostBookmarks } from '~/lib/posts/bookmarks/post-bookmarks-cache';
import { resetPostComments } from '~/lib/posts/comments/post-comments-cache';
import { resetPostReactions } from '~/lib/posts/reactions/post-reactions-cache';
import { resetPostReads } from '~/lib/posts/reads/post-read-store';
import { resetPostViews } from '~/lib/posts/views/post-view-store';

export type ListSession = {
  viewerId: string | null;
  language: string;
};
type SessionState = { session: ListSession | undefined; generation: number };
const states = new WeakMap<QueryClient, SessionState>();

export function getListSession(client: QueryClient) {
  return states.get(client) ?? { session: undefined, generation: 0 };
}

export const LIST_SESSION_CHANNEL = 'boutlet:list-session';
export const LIST_SESSION_RESET_EVENT = 'boutlet:list-session-reset';

/** Call after authentication changes, before navigating to a cached list. */
export function resetListSession(client: QueryClient, broadcast = true) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function')
    window.dispatchEvent(new Event(LIST_SESSION_RESET_EVENT));
  const previous = getListSession(client);
  resetPostViews(client);
  resetPostReads(client);
  resetPostReactions(client);
  resetPostBookmarks(client);
  resetPostComments(client);
  states.set(client, { session: undefined, generation: previous.generation + 1 });
  void client.cancelQueries({ queryKey: ['lists'] });
  client.removeQueries({ queryKey: ['lists'] });
  if (broadcast && !isServer && typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(LIST_SESSION_CHANNEL);
    channel.postMessage('reset');
    channel.close();
  }
}

export function setListSession(client: QueryClient, session: ListSession) {
  const previous = getListSession(client);
  if (previous.session && previous.session.viewerId !== session.viewerId) {
    resetListSession(client);
  }
  states.set(client, { session, generation: getListSession(client).generation });
}

export function isListGenerationCurrent(client: QueryClient, generation?: number) {
  return generation === undefined || generation === getListSession(client).generation;
}
