import type { SafePost } from '~/common/types/data.types';
import type { PostQuote } from '~/common/types/post-bout-context.types';
import {
  normalizePostLocale,
  POST_TRANSLATION_LOCALES,
} from '~/common/utils/post-localization';

export type PostBoutContext = NonNullable<SafePost['boutContext']>;
export type PostBoutRoundState = 'open' | 'reviewing' | 'finalizing' | 'closed';
export type PostBoutQuote = Omit<PostQuote, 'id'> & {
  id: string | null;
};

/** Bout and Mission use expandable post cards regardless of their source Post format. */
export function getPostFeedPresentation(
  post: Pick<SafePost, 'type' | 'boutContext'>,
): 'note' | 'article' {
  const role = post.boutContext?.role;
  return post.type === 'ARTICLE' && role !== 'BOUT' && role !== 'MISSION'
    ? 'article'
    : 'note';
}

type AuthorPresentation = 'NONE' | 'PROFILE';
type PublicationPresentation = {
  authorPresentation?: unknown;
  publicationOrigin?: unknown;
};

/** Public attribution is content policy, independent of account roles. */
export function getPostAuthorPresentation(
  post: Pick<SafePost, 'boutContext'>,
): AuthorPresentation {
  const context = post.boutContext;
  if (!context || (context.role !== 'BOUT' && context.role !== 'MISSION'))
    return 'PROFILE';
  const publication = context.role === 'BOUT' ? context.topic : context.mission;
  return publicationAuthorPresentation({
    authorPresentation:
      context.authorPresentation !== undefined
        ? context.authorPresentation
        : publication?.authorPresentation,
    publicationOrigin:
      context.publicationOrigin !== undefined
        ? context.publicationOrigin
        : publication?.publicationOrigin,
  });
}

/** The linked card's policy is independent from the outer card's policy. */
export function getPostQuoteAuthorPresentation(quote: PostBoutQuote): AuthorPresentation {
  if (quote.kind !== 'BOUT' && quote.kind !== 'MISSION') return 'PROFILE';
  return publicationAuthorPresentation({
    authorPresentation: quote.authorPresentation,
    publicationOrigin: quote.publicationOrigin,
  });
}

function publicationAuthorPresentation(
  publication: PublicationPresentation,
): AuthorPresentation {
  if (
    publication.publicationOrigin === 'PLATFORM_PREPARED' ||
    publication.publicationOrigin === 'COMMUNITY_PROMOTED'
  )
    return 'NONE';
  if (publication.authorPresentation === 'PROFILE') return 'PROFILE';
  // Unknown explicit values must not reveal a platform profile on old clients.
  if (publication.authorPresentation !== undefined) return 'NONE';
  return publication.publicationOrigin === 'USER_CREATED' ? 'PROFILE' : 'NONE';
}

/** A bounty status describes the linked recruitment round, never the post itself. */
export function getPostBoutRoundState(
  round: PostBoutContext['round'],
  snapshotAt: number,
): PostBoutRoundState | null {
  if (!round) return null;
  switch (round.status) {
    case 'OPEN': {
      const closesAt = Date.parse(round.submissionsCloseAt);
      if (!Number.isFinite(closesAt)) return null;
      return closesAt <= snapshotAt ? 'closed' : 'open';
    }
    case 'REVIEWING':
      return 'reviewing';
    case 'FINALIZING':
      return 'finalizing';
    case 'FINALIZED':
    case 'CLOSED':
      return 'closed';
    default:
      return null;
  }
}

/** Prefer the public recruitment round, then its explicitly announced budget. Never round integer units. */
export function getPostBoutBountyAmount(
  context: PostBoutContext | null | undefined,
): string | null {
  if (!context || (context.role !== 'BOUT' && context.role !== 'MISSION')) return null;
  const budget = context.round ?? context.bountyBudget;
  if (!budget) return null;
  const { budgetUnits, unitDecimals, unitSymbol } = budget;
  if (
    typeof budgetUnits !== 'string' ||
    budgetUnits.length < 1 ||
    budgetUnits.length > 78 ||
    /[^0-9]/.test(budgetUnits) ||
    !Number.isInteger(unitDecimals) ||
    unitDecimals < 0 ||
    unitDecimals > 18 ||
    typeof unitSymbol !== 'string'
  )
    return null;
  const symbol = unitSymbol.trim();
  const units = budgetUnits.replace(/^0+/, '') || '0';
  if (!symbol || units === '0') return null;
  const padded = units.padStart(unitDecimals + 1, '0');
  const whole = unitDecimals ? padded.slice(0, -unitDecimals) : padded;
  const fraction = unitDecimals ? padded.slice(-unitDecimals).replace(/0+$/, '') : '';
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${grouped}${fraction ? `.${fraction}` : ''} ${symbol}`;
}

/**
 * Request the viewer's content language for shallow linked Posts. The detail
 * loader validates the current full translation and redirects to the original
 * when unavailable; preview text alone cannot determine body/caption coverage.
 */
export function getPostBoutContextPath(
  post: { id: string; lang?: string | null },
  language?: string | null,
): string {
  const path = `/posts/${encodeURIComponent(post.id)}`;
  const locale = normalizePostLocale(language);
  return locale &&
    locale !== normalizePostLocale(post.lang) &&
    POST_TRANSLATION_LOCALES.some((supported) => supported === locale)
    ? `${path}/${locale}`
    : path;
}

/** Quotes are shallow snapshots: never mount the source document or its widgets. */
export function getPostBoutQuote(post: SafePost): PostBoutQuote | null {
  if (post.quote !== undefined) return post.quote?.id === post.id ? null : post.quote;
  const context = post.boutContext;
  if (!context) return null;
  if (context.quote !== undefined)
    return context.quote?.id === post.id ? null : context.quote;
  // Legacy API responses only: no ordinary/Bout quote may be synthesized from the current Post.
  if (post.originalPostId || context.role === 'BOUT') return null;
  const quote =
    context.role === 'SIGNAL' && context.mission
      ? missionQuote(context.mission, context.mission.post?.id ?? null)
      : topicQuote(context, context.topic.post?.id ?? null);
  return quote.id === post.id ? null : quote;
}

function topicQuote(context: PostBoutContext, id: string | null): PostBoutQuote {
  return {
    kind: 'BOUT',
    ...quotePublicationPresentation(context.topic),
    id,
    title: context.topic.post?.title?.trim() || context.topic.title,
    // Entity summaries are not the representative Post preview's translation source.
    i18n: {
      title: context.topic.post?.title?.trim()
        ? context.topic.post.i18n?.title
        : undefined,
    },
    previewText: context.topic.summary,
    lang: context.topic.post?.lang ?? context.topic.lang ?? '',
    publishedAt: null,
    author: null,
    thumbnail: null,
  };
}

function missionQuote(
  mission: NonNullable<PostBoutContext['mission']>,
  id: string | null,
): PostBoutQuote {
  return {
    kind: 'MISSION',
    ...quotePublicationPresentation(mission),
    id,
    title: mission.post?.title?.trim() || mission.title,
    i18n: { title: mission.post?.title?.trim() ? mission.post.i18n?.title : undefined },
    previewText: mission.description,
    lang: mission.post?.lang ?? '',
    publishedAt: null,
    author: null,
    thumbnail: null,
  };
}

function quotePublicationPresentation(
  publication: Pick<PostBoutQuote, 'publicationOrigin' | 'authorPresentation'>,
) {
  return {
    ...(publication.publicationOrigin !== undefined && {
      publicationOrigin: publication.publicationOrigin,
    }),
    ...(publication.authorPresentation !== undefined && {
      authorPresentation: publication.authorPresentation,
    }),
  };
}
