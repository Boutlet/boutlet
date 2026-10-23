import type { SafePost } from '~/common/types/data.types';
import type { PostBoutContext } from '~/common/types/post-bout-context.types';
import { normalizePostLocale } from '~/common/utils/post-localization';
import { localizedText } from '~/components/domain/post/post-item/utils/post-article-preview';
import {
  getPostAuthorPresentation,
  getPostBoutBountyAmount,
  getPostBoutContextPath,
} from '~/lib/posts/post-bout-presentation';
import {
  type ConnectedPostType,
  postConnectionsFilter,
} from '~/lib/posts/post-connections';

export type SidePanelParent = {
  id: string;
  title: string;
  role: 'BOUT' | 'MISSION';
  lang?: string;
  path: string;
};

/** Only public representative Posts supplied by the access-filtered context may be linked. */
export function getSidePanelParent(
  post: SafePost,
  language: string | null = null,
): SidePanelParent | null {
  const context = post.boutContext;
  if (!context || context.role === 'BOUT') return null;
  const mission = context.role === 'SIGNAL' ? context.mission : null;
  const parent = mission ?? context.topic;
  if (!parent.post || parent.post.id === post.id) return null;
  const quote = post.quote ?? context.quote;
  if (quote?.id === parent.post.id && quote.accessStatus === 'UNAVAILABLE') return null;
  const sourceLocale = normalizePostLocale(parent.post.lang);
  const translationLanguage =
    normalizePostLocale(language) === sourceLocale ? null : language;
  const translatedTitle = parent.post.title?.trim()
    ? localizedText(parent.post.i18n?.title, translationLanguage)
    : '';
  return {
    id: parent.post.id,
    title: translatedTitle || parent.post.title?.trim() || parent.title,
    lang: (translatedTitle ? normalizePostLocale(language) : sourceLocale) ?? undefined,
    path: getPostBoutContextPath(parent.post, language),
    role: mission ? 'MISSION' : 'BOUT',
  };
}

export function sidePanelConnectionsFilter(postId: string, type: ConnectedPostType) {
  return { ...postConnectionsFilter(postId, type), limit: 6 };
}

/** Bound each section, omit the current Post, and never present the wrong relationship type. */
export function selectSidePanelConnections(
  posts: SafePost[],
  currentPostId: string,
  type: Exclude<ConnectedPostType, 'all'>,
  limit: number,
  excludeAuthorId?: string | null,
): SafePost[] {
  const seen = new Set([currentPostId]);
  return posts
    .filter((post) => {
      if (seen.has(post.id) || (excludeAuthorId && post.authorId === excludeAuthorId))
        return false;
      seen.add(post.id);
      const role = post.boutContext?.role;
      return type === 'signal'
        ? role === 'SIGNAL'
        : type === 'mission'
          ? role === 'MISSION'
          : role !== 'SIGNAL' && role !== 'MISSION';
    })
    .slice(0, limit);
}

export function getSidePanelMaxAward(context: PostBoutContext): string | null {
  if (!context.round?.maxAwardUnits) return null;
  return getPostBoutBountyAmount({
    ...context,
    round: { ...context.round, budgetUnits: context.round.maxAwardUnits },
  });
}

/** A platform post must not turn into an indirect link to its internal operator. */
export function getSidePanelAuthorId(post: SafePost): string | null {
  return getPostAuthorPresentation(post) === 'PROFILE' ? post.authorId : null;
}
