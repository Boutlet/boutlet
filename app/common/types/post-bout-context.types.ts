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

export type PostBoutContext = {
  role: 'BOUT' | 'MISSION' | 'SIGNAL';
  topic: {
    id: string;
    title: string;
    summary: string | null;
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
