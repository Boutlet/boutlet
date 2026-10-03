import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { PostBlock } from '~/common/types/post-blocks-v1.types';
import type { SocialEmbedPreviewState } from '~/components/ui/patterns/social-embed/social-embed.types';
import { useOptionalTheme } from '~/hooks/use-theme';
import { useUiLanguage } from '~/lib/i18n';

import type { RenderLinkPreviewsById } from '../types/post-renderer-resources.types';
import type { ClampPlanItem } from '../utils/post-document-clamp';
import {
  getSocialPostPreviewSource,
  type SocialPostPreviewSnapshot,
  summarizeSocialPostPreviews,
  updateSocialPostPreviewSnapshot,
} from '../utils/post-social-preview';

/** Observe visible feed widgets without changing the atomic block/line plan. */
export function usePostSocialPreview({
  blocks,
  documentKey,
  planMap,
  linkPreviewsById,
  track,
}: {
  blocks: PostBlock[];
  documentKey: string;
  planMap?: ReadonlyMap<string, ClampPlanItem>;
  track: boolean;
  linkPreviewsById?: RenderLinkPreviewsById;
}) {
  const language = useUiLanguage();
  const theme = useOptionalTheme();
  const sources = useMemo(
    () =>
      track
        ? blocks.flatMap((block) => {
            if (planMap?.get(block.id)?.mode === 'hidden') return [];
            const source = getSocialPostPreviewSource(block, linkPreviewsById);
            return source ? [source] : [];
          })
        : [],
    [blocks, planMap, track, linkPreviewsById],
  );
  const sourceKey = JSON.stringify([documentKey, language, theme, sources]);
  // An A -> B -> A transition still gets a new identity, rejecting late B callbacks.
  const scope = useMemo(() => ({ sourceKey }), [sourceKey]);
  const activeScope = useRef(scope);
  const [snapshot, setSnapshot] = useState<SocialPostPreviewSnapshot | null>(null);
  useLayoutEffect(() => {
    activeScope.current = scope;
  }, [scope]);
  const update = useCallback(
    (blockId: string, state: SocialEmbedPreviewState) => {
      if (activeScope.current !== scope) return;
      setSnapshot((previous) =>
        updateSocialPostPreviewSnapshot(
          previous,
          scope,
          activeScope.current,
          blockId,
          state,
        ),
      );
    },
    [scope],
  );
  const callbacks = useMemo(
    () =>
      new Map(
        sources.map((source) => [
          source.blockId,
          (state: SocialEmbedPreviewState) => update(source.blockId, state),
        ]),
      ),
    [sources, update],
  );
  const state = summarizeSocialPostPreviews(
    sources.map((source) => source.blockId),
    snapshot?.scope === scope ? snapshot.states : new Map(),
  );
  return { ...state, hasSocial: sources.length > 0, callbacks };
}
