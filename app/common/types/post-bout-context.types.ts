/** Minimal, access-filtered V2 metadata for a feed card. Amounts remain integer strings. */
export type BoutContextPost = {
  id: string;
  title: string | null;
  lang: string;
};

export type BoutContextReference = BoutContextPost & {
  previewText: string | null;
  author: { displayName: string; handle: string } | null;
};

/** Preview of an accessible representative Post; URLs are unsigned public media only. */
export type PostBoutQuote = {
  kind: 'POST' | 'BOUT' | 'MISSION' | 'SIGNAL';
  /** The representative Post ID used by /posts/:id for every quote kind. */
  id: string;
  title: string | null;
  previewText: string | null;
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

export type PostBoutContext = {
  role: 'BOUT' | 'MISSION' | 'SIGNAL';
  /** Undefined is a legacy response; null means no accessible representative Post. */
  quote?: PostBoutQuote | null;
  topic: {
    id: string;
    title: string;
    summary: string | null;
    lang?: string;
    post: BoutContextPost | null;
  };
  mission: {
    id: string;
    title: string;
    description: string | null;
    post: BoutContextPost | null;
  } | null;
  season: { id: string; ordinal: number; name: string } | null;
  round: {
    id: string;
    title: string;
    status: 'OPEN' | 'REVIEWING' | 'FINALIZING' | 'FINALIZED' | 'CLOSED';
    submissionsCloseAt: string;
    budgetUnits: string;
    maxAwardUnits: string | null;
    unitSymbol: string;
    unitDecimals: number;
  } | null;
  signalCount: number | null;
  contributionDelta: string | null;
  evidenceCount: number | null;
  references: BoutContextReference[];
};
