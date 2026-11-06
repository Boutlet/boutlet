import type { ChoiceContext } from '~/common/choices/participation-choice';
import type { SignalComposeRewardInfo } from '~/lib/posts/compose/signal-compose';

/** Publication provenance, independent of the operator's identity or current user role. */
export type BoutPublicationOrigin =
  | 'PLATFORM_PREPARED'
  | 'COMMUNITY_PROMOTED'
  | 'USER_CREATED';

export type BoutAuthorPresentation = 'NONE' | 'PROFILE';

/** Public preview translations only; full document translations stay on the source Post. */
export type PostPreviewI18n = {
  title?: Partial<Record<'en' | 'ja' | 'ko', string>>;
  previewText?: Partial<Record<'en' | 'ja' | 'ko', string>>;
};

/** Minimal, access-filtered V2 metadata for a feed card. Amounts remain integer strings. */
export type BoutContextPost = {
  id: string;
  title: string | null;
  i18n?: PostPreviewI18n | null;
  lang: string;
};

export type BoutContextReference = BoutContextPost & {
  previewText: string | null;
  author: { displayName: string; handle: string } | null;
};

/** Shallow preview of an accessible quoted Post; independent from its containing role. */
export type PostQuote = {
  /** Present only after anonymous eligibility was independently checked. Never infer from viewer access. */
  seo?: {
    publicIndexable: true;
    type: 'ARTICLE' | 'NOTE';
    /** Neutral source URL; no unverified translation suffix. */
    canonicalUrl: string;
  };
  /** An unavailable source retains only the relationship, not its metadata. */
  accessStatus?: 'AVAILABLE' | 'UNAVAILABLE';
  kind: 'POST' | 'BOUT' | 'MISSION' | 'SIGNAL';
  /** Server-derived display policy for this quote, not its containing card. */
  authorPresentation?: BoutAuthorPresentation;
  /** Only Bout/Mission quotes have publication provenance; ordinary Posts keep attribution. */
  publicationOrigin?: BoutPublicationOrigin;
  /** The representative Post ID used by /posts/:id for every quote kind. */
  id: string;
  title: string | null;
  previewText: string | null;
  i18n?: PostPreviewI18n | null;
  lang: string;
  publishedAt: string | null;
  author: {
    displayName: string;
    handle: string;
    avatarUrl?: string | null;
  } | null;
  thumbnail: {
    url: string;
    width?: number | null;
    height?: number | null;
    blurhash?: string | null;
  } | null;
};

/** Compatibility alias for the V2 context; ordinary quote UI can reuse PostQuote later. */
export type PostBoutQuote = PostQuote;

export type PostBoutContext = {
  /** Published target choices, or the exact frozen choice on a Signal. */
  choice?: ChoiceContext | null;
  role: 'BOUT' | 'MISSION' | 'SIGNAL';
  /** Presentation only: underlying Post authorship and internal audit ownership remain intact. */
  authorPresentation?: BoutAuthorPresentation;
  /** Signal authorship is independent of its parent Bout/Mission origin. */
  publicationOrigin?: BoutPublicationOrigin;
  /** Undefined is a legacy response; null suppresses all quote fallbacks. */
  quote?: PostBoutQuote | null;
  topic: {
    id: string;
    title: string;
    summary: string | null;
    lang?: string;
    publicationOrigin?: BoutPublicationOrigin;
    authorPresentation?: BoutAuthorPresentation;
    post: BoutContextPost | null;
  };
  mission: {
    id: string;
    title: string;
    description: string | null;
    publicationOrigin?: BoutPublicationOrigin;
    authorPresentation?: BoutAuthorPresentation;
    post: BoutContextPost | null;
  } | null;
  season: { id: string; ordinal: number; name: string } | null;
  /** Explicitly announced budget; independent from recruitment eligibility and private drafts. */
  bountyBudget?: {
    /** Optional on legacy responses; an amount alone does not prove open recruitment. */
    status?: 'OPEN' | 'REVIEWING' | 'FINALIZING' | 'FINALIZED' | 'CLOSED';
    /** Effective reward cutoff, including an earlier season deadline. */
    submissionsCloseAt?: string;
    budgetUnits: string;
    unitSymbol: string;
    unitDecimals: number;
  } | null;
  round: {
    id: string;
    title: string;
    status: 'OPEN' | 'REVIEWING' | 'FINALIZING' | 'FINALIZED' | 'CLOSED';
    submissionsCloseAt: string;
    /** Card payloads also need the season cutoff to expire without a refetch. */
    seasonSubmissionsEndAt?: string;
    budgetUnits: string;
    maxAwardUnits: string | null;
    unitSymbol: string;
    unitDecimals: number;
  } | null;
  /** Detail-only public conditions for the exact displayed round; absent on feed payloads. */
  rewardInfo?: SignalComposeRewardInfo | null;
  /** Accessible published Posts directly quoting this Post, with legacy V2 parents included once. */
  connectedPostCount?: number;
  /** Direct Mission quote Posts; a subset of connectedPostCount, only for Bout cards. */
  connectedMissionCount?: number;
  /** Direct Signal quote Posts; a subset of connectedPostCount, not the entire Bout tree. */
  connectedSignalCount?: number;
  signalCount: number | null;
  contributionDelta: string | null;
  evidenceCount: number | null;
  references: BoutContextReference[];
};
