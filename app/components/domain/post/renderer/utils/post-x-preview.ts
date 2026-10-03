import type { PostBlock } from '~/common/types/post-blocks-v1.types';
import { buildXPostUrl, parseXPostUrl } from '~/common/utils/x-post-url';
import type { XPostPreviewState } from '~/components/ui/patterns/x-post-embed';

/** Match both current embed blocks and pre-widget link cards. Invalid URLs stay fallbacks. */
export function getXPostPreviewSource(block: PostBlock) {
  if (block.type !== 'linkPreview' && (block.type !== 'embed' || block.provider !== 'x'))
    return null;
  const url =
    block.type === 'linkPreview'
      ? block.url
      : (block.url ?? (block.statusId && buildXPostUrl(block.statusId)));
  if (!url || !parseXPostUrl(url)) return null;
  return { blockId: block.id, url, title: block.title };
}

export function summarizeXPostPreviews(
  blockIds: string[],
  states: ReadonlyMap<string, XPostPreviewState>,
) {
  let pending = false;
  let truncated = false;
  for (const blockId of blockIds) {
    const state = states.get(blockId);
    // Do not consider a lazy widget read before its first state arrives.
    pending ||= state?.pending ?? true;
    truncated ||= state?.truncated ?? false;
  }
  return { pending, truncated };
}

export type XPostPreviewSnapshot = {
  scope: object;
  states: ReadonlyMap<string, XPostPreviewState>;
};

/** A previous widget generation must never replace the current document's read state. */
export function updateXPostPreviewSnapshot(
  previous: XPostPreviewSnapshot | null,
  scope: object,
  activeScope: object,
  blockId: string,
  state: XPostPreviewState,
): XPostPreviewSnapshot | null {
  if (activeScope !== scope) return previous;
  const states = previous?.scope === scope ? previous.states : new Map();
  const current = states.get(blockId);
  if (
    previous?.scope === scope &&
    current?.pending === state.pending &&
    current.truncated === state.truncated
  ) {
    return previous;
  }
  const next = new Map(states);
  next.set(blockId, state);
  return { scope, states: next };
}
