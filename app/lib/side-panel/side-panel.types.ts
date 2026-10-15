import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';

export type SidePanelContext = 'default' | 'post' | 'explore' | 'channel' | 'market';
export type SidePanelRequest = {
  context: SidePanelContext;
  postId?: string;
  channelId?: string;
  symbol?: string;
};
export type SidePanelSeason = {
  id: string;
  ordinal: number;
  title: string;
  description: string | null;
  status: 'ACTIVE' | 'REVIEWING' | 'FINALIZED' | 'ARCHIVED';
  startsAt: string;
  submissionsEndAt: string;
  reviewsEndAt: string;
  termsText: string | null;
};
export type SidePanelTopic = { value: string; kind: 'category' | 'tag' };
export type SidePanelChannel = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  avatarUrl: string | null;
  memberCount: number;
};
/** Every post group uses the same access-filtered posts and resource bundle as the feed. */
export type SidePanelData = {
  scope: HomePostsScope;
  context: SidePanelContext;
  season: SidePanelSeason | null;
  source: HomePostsPage | null;
  parent: HomePostsPage | null;
  recruitments: HomePostsPage | null;
  signals: HomePostsPage | null;
  missions: HomePostsPage | null;
  connections: HomePostsPage | null;
  stories: HomePostsPage | null;
  authors: HomePostsPage | null;
  topics: SidePanelTopic[];
  channels: SidePanelChannel[];
};
