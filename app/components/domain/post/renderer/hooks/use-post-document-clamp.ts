import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { PostBlock } from '~/common/types/post-blocks-v1.types';

import type { PostClampOptions } from '../types/post-renderer.types';
import {
  buildClampPlan,
  CLAMP_BASE_LINE_PX,
  type ClampPlanItem,
  getMeasurementBlocks,
  type MeasuredBlockMetaMap,
  resolveClampOptions,
} from '../utils/post-document-clamp';

type MeasurementSnapshot = {
  blocks: PostBlock[];
  documentKey: string;
  lines: number;
  tableMaxHeight: number;
  codeMaxHeight: number;
  meta: MeasuredBlockMetaMap;
};

function equalMeasurements(left: MeasuredBlockMetaMap, right: MeasuredBlockMetaMap) {
  if (left.size !== right.size) return false;
  for (const [id, value] of left) {
    const previous = right.get(id);
    if (
      !previous ||
      previous.textLines !== value.textLines ||
      previous.contentHeight !== value.contentHeight
    ) {
      return false;
    }
  }
  return true;
}

export function usePostDocumentClamp({
  blocks,
  options,
  documentKey,
}: {
  blocks: PostBlock[];
  options?: false | PostClampOptions;
  documentKey: string;
}) {
  const [expandedDocumentKey, setExpandedDocumentKey] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<MeasurementSnapshot | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nodesRef = useRef(new Map<string, HTMLDivElement>());
  const observerRef = useRef<ResizeObserver | null>(null);
  const scheduleRef = useRef<(() => void) | null>(null);
  const controlledExpanded = options ? options.expanded : undefined;
  const onExpandedChange = options ? options.onExpandedChange : undefined;
  const expanded = controlledExpanded ?? expandedDocumentKey === documentKey;
  const shouldClamp = !!options && !expanded;
  const { lines, blockMaxHeight } = resolveClampOptions(options);
  const tableMaxHeight = blockMaxHeight.table;
  const codeMaxHeight = blockMaxHeight.code;
  const expand = useCallback(() => {
    if (controlledExpanded === undefined) setExpandedDocumentKey(documentKey);
    onExpandedChange?.(true);
  }, [controlledExpanded, documentKey, onExpandedChange]);

  useLayoutEffect(() => {
    // Forget the previous document even when the next one never needs DOM measurement.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setExpandedDocumentKey((current) => (current === documentKey ? current : null));
  }, [documentKey]);

  const measurementBlocks = useMemo(
    () => (shouldClamp ? getMeasurementBlocks(blocks, lines) : []),
    [blocks, shouldClamp, lines],
  );

  const registerMeasurement = useCallback((id: string, node: HTMLDivElement | null) => {
    const previous = nodesRef.current.get(id);
    if (previous === node) return;
    if (previous) observerRef.current?.unobserve(previous);
    if (node) {
      nodesRef.current.set(id, node);
      observerRef.current?.observe(node);
    } else {
      nodesRef.current.delete(id);
    }
    scheduleRef.current?.();
  }, []);

  const ready =
    !shouldClamp ||
    measurementBlocks.length === 0 ||
    (snapshot?.blocks === blocks &&
      snapshot.documentKey === documentKey &&
      snapshot.lines === lines &&
      snapshot.tableMaxHeight === tableMaxHeight &&
      snapshot.codeMaxHeight === codeMaxHeight);

  useLayoutEffect(() => {
    if (!shouldClamp || measurementBlocks.length === 0) return;
    let disposed = false;
    let frame: number | null = null;

    const measure = () => {
      if (disposed) return;
      const meta: MeasuredBlockMetaMap = new Map();
      for (const block of measurementBlocks) {
        const node = nodesRef.current.get(block.id);
        if (!node) return;
        const content =
          node.querySelector<HTMLElement>('[data-post-measure-content]') ?? node;
        meta.set(
          block.id,
          block.type === 'code' || block.type === 'table'
            ? {
                contentHeight: Math.max(
                  content.scrollHeight,
                  content.getBoundingClientRect().height,
                ),
              }
            : {
                textLines: Math.max(
                  1,
                  Math.ceil(node.getBoundingClientRect().height / CLAMP_BASE_LINE_PX),
                ),
              },
        );
      }

      setSnapshot((previous) => {
        if (
          previous?.blocks === blocks &&
          previous.documentKey === documentKey &&
          previous.lines === lines &&
          previous.tableMaxHeight === tableMaxHeight &&
          previous.codeMaxHeight === codeMaxHeight &&
          equalMeasurements(previous.meta, meta)
        ) {
          return previous;
        }
        return { blocks, documentKey, lines, tableMaxHeight, codeMaxHeight, meta };
      });
    };

    const schedule = () => {
      if (disposed || frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        measure();
      });
    };
    scheduleRef.current = schedule;
    const observer = new ResizeObserver(schedule);
    observerRef.current = observer;
    if (containerRef.current) observer.observe(containerRef.current);
    for (const block of measurementBlocks) {
      const node = nodesRef.current.get(block.id);
      if (node) observer.observe(node);
    }
    document.fonts?.addEventListener('loadingdone', schedule);
    void document.fonts?.ready.then(schedule);
    measure();

    return () => {
      disposed = true;
      if (frame !== null) cancelAnimationFrame(frame);
      observer.disconnect();
      observerRef.current = null;
      scheduleRef.current = null;
      document.fonts?.removeEventListener('loadingdone', schedule);
    };
  }, [
    blocks,
    documentKey,
    shouldClamp,
    measurementBlocks,
    lines,
    tableMaxHeight,
    codeMaxHeight,
  ]);

  const result = useMemo(() => {
    if (!shouldClamp) {
      return {
        plan: blocks.map((block): ClampPlanItem => ({ blockId: block.id, mode: 'full' })),
        hasHidden: false,
      };
    }
    return buildClampPlan({
      blocks,
      measuredBlockMeta: ready ? snapshot?.meta : undefined,
      options: { lines, blockMaxHeight: { table: tableMaxHeight, code: codeMaxHeight } },
    });
  }, [blocks, shouldClamp, ready, snapshot, lines, tableMaxHeight, codeMaxHeight]);

  const planMap = useMemo(
    () => new Map(result.plan.map((item) => [item.blockId, item])),
    [result.plan],
  );

  return {
    shouldClamp,
    expanded,
    expand,
    ready,
    planMap,
    hasHidden: result.hasHidden,
    measurementBlocks,
    registerMeasurement,
    containerRef,
  };
}
