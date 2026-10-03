import type { PostBlock } from '~/common/types/post-blocks-v1.types';

import { getSocialPostPreviewSource } from './post-social-preview';

export {
  summarizeSocialPostPreviews as summarizeXPostPreviews,
  updateSocialPostPreviewSnapshot as updateXPostPreviewSnapshot,
  type SocialPostPreviewSnapshot as XPostPreviewSnapshot,
} from './post-social-preview';

/** X-only compatibility helper; other providers use the shared social policy. */
export function getXPostPreviewSource(block: PostBlock) {
  const source = getSocialPostPreviewSource(block);
  if (source?.provider !== 'x') return null;
  return { blockId: source.blockId, url: source.url, title: source.title };
}
