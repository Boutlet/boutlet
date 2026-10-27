/** Server-owned discovery contract. Legacy profile/bookmark/connection feeds are unchanged. */
export type DiscoverySort = 'recommended' | 'latest' | 'popular';
export type DiscoveryType = 'all' | 'post' | 'stories' | 'recruitment' | 'signal';
export type DiscoveryTopic = 'all' | 'crypto' | 'finance' | 'ai' | 'society';
export interface DiscoveryPostsArgs {
  surface: 'home' | 'explore' | 'search' | 'channel' | 'sidebar';
  sort?: DiscoverySort;
  type?: DiscoveryType;
  topic?: DiscoveryTopic;
  openOnly?: boolean;
  rewardOnly?: boolean;
  keyword?: string;
  userId?: string;
  channelId?: string;
  channelSlug?: string;
  channelSlugs?: string[];
  relatedAssets?: string[];
  hasAssets?: boolean;
  recentDays?: number;
  authorId?: string;
  excludeIds?: string[];
  excludeAuthorIds?: string[];
  /** Sidebar-only policy; channel side panels keep their channel access scope. */
  excludeOfficialPosts?: boolean;
  distinctAuthors?: boolean;
  requireReaction?: boolean;
  requireVisibleAuthor?: boolean;
  connectedToPostId?: string;
  connectedPostType?: 'all' | 'mission' | 'signal' | 'quote';
  limit?: number;
  cursor?: string | null;
  theme?: 'light' | 'dark';
  signal?: AbortSignal;
  summary?: boolean;
  /** Internal metadata queries: no resource/context hydration. */
  metadataOnly?: boolean;
}
export interface DiscoverySnapshot {
  version: 1;
  id: string;
  key: string;
  filterHash: string;
  createdAt: number;
  expiresAt: number;
  count: number;
}

/** Booleans preserve the original announcement reader for in-flight cursors. */
export type DiscoverySnapshotStream =
  | boolean
  | 'ordinary'
  | 'recruitment'
  | 'announcements';

export type DiscoveryHomeLane =
  | 'ranked'
  | 'fresh-post'
  | 'signal'
  | 'fresh-signal'
  | 'recruitment'
  | 'announcements';
export type DiscoveryHomeRole = 'POST' | 'BOUT' | 'MISSION' | 'SIGNAL';

export interface DiscoverySnapshotItem {
  ordinal: number;
  postId: string;
  authorId: string | null;
  /** Desired feed position for scheduled official notices; absent on legacy snapshots. */
  announcementSlot?: number | null;
  /** Frozen open/recent recruitment classification for disjoint mixed-feed streams. */
  recruitmentCandidate?: boolean | null;
  /** V4 home snapshots retain disjoint lanes and per-author offsets for bounded reads. */
  homeLane?: DiscoveryHomeLane | null;
  homeAuthorKey?: string | null;
  homeAuthorRank?: number | null;
  homeLaneOrdinal?: number | null;
  homeRole?: DiscoveryHomeRole | null;
  homeAuthorCount?: number | null;
}
