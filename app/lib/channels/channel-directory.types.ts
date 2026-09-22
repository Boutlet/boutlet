import type { SafePost } from '~/common/types/data.types';

import type { CuratedChannelSlug } from './curated-channels';

/** Directory cards never receive post documents, author data or signed resources. */
export type ChannelHighlightPost = Pick<
  SafePost,
  'id' | 'title' | 'previewText' | 'i18n' | 'commentCount' | 'reactionCount' | 'viewCount'
>;

export type ChannelHighlights = Partial<
  Record<CuratedChannelSlug, ChannelHighlightPost | null>
>;
