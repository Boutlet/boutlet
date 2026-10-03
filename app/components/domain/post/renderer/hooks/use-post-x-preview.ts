import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { PostBlock } from '~/common/types/post-blocks-v1.types';
import type { XPostPreviewState } from '~/components/ui/patterns/x-post-embed';
import { useUiLanguage } from '~/lib/i18n';

import type { ClampPlanItem } from '../utils/post-document-clamp';
import {
  getXPostPreviewSource,
  summarizeXPostPreviews,
  updateXPostPreviewSnapshot,
  type XPostPreviewSnapshot,
} from '../utils/post-x-preview';

/** Observe visible feed widgets without changing the atomic block/line plan. */
export function usePostXPreview({
  blocks,
  documentKey,
  planMap,
  track,
}: {
  blocks: PostBlock[];
  documentKey: string;
  planMap?: ReadonlyMap<string, ClampPlanItem>;
  track: boolean;
}) {
  const language = useUiLanguage();
  const sources = useMemo(
    () =>
      track
        ? blocks.flatMap((block) => {
            if (planMap?.get(block.id)?.mode === 'hidden') return [];
            const source = getXPostPreviewSource(block);
            return source ? [source] : [];
          })
        : [],
    [blocks, planMap, track],
  );
  const sourceKey = JSON.stringify([documentKey, language, sources]);
  // An A -> B -> A transition still gets a new identity, rejecting late B callbacks.
  const scope = useMemo(() => ({ sourceKey }), [sourceKey]);
  const activeScope = useRef(scope);
  const [snapshot, setSnapshot] = useState<XPostPreviewSnapshot | null>(null);
  useLayoutEffect(() => {
    activeScope.current = scope;
  }, [scope]);
  const update = useCallback(
    (blockId: string, state: XPostPreviewState) => {
      if (activeScope.current !== scope) return;
      setSnapshot((previous) =>
        updateXPostPreviewSnapshot(previous, scope, activeScope.current, blockId, state),
      );
    },
    [scope],
  );
  const callbacks = useMemo(
    () =>
      new Map(
        sources.map((source) => [
          source.blockId,
          (state: XPostPreviewState) => update(source.blockId, state),
        ]),
      ),
    [sources, update],
  );
  const state = summarizeXPostPreviews(
    sources.map((source) => source.blockId),
    snapshot?.scope === scope ? snapshot.states : new Map(),
  );
  return { ...state, hasX: sources.length > 0, callbacks };
}
