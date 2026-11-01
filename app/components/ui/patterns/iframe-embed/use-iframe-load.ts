import { type RefObject, useEffect, useRef, useState } from 'react';

import { observeEmbedLoad } from './embed-loading';
import { preconnectIframeSource } from './iframe-preconnect';

export const IFRAME_EMBED_LOAD_TIMEOUT_MS = 20_000;
type LoadState = { status: 'idle' | 'loading' | 'loaded' | 'failed'; generation: number };
type PendingLoad = {
  generation: number;
  finish: (error?: Error, aborted?: boolean) => void;
};

/** The shared queue owns admission; the actual iframe lifecycle owns its slot. */
export function useIframeLoad(
  targetRef: RefObject<HTMLElement | null>,
  {
    lazy = true,
    timeoutMs = IFRAME_EMBED_LOAD_TIMEOUT_MS,
    src,
  }: { lazy?: boolean; timeoutMs?: number; src?: string } = {},
) {
  // Even eager editor viewers wait for hydration, so an SSR iframe cannot load
  // before React installs its onLoad handler and leave the queue permanently busy.
  const [state, setState] = useState<LoadState>({ status: 'idle', generation: 0 });
  const [retryCount, setRetryCount] = useState(0);
  const sequence = useRef(0);
  const pending = useRef<PendingLoad | null>(null);

  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;
    let disposed = false;
    const cancel = observeEmbedLoad(
      target,
      (signal) => {
        if (disposed || signal.aborted) return;
        const generation = ++sequence.current;
        return new Promise<void>((resolve, reject) => {
          let settled = false;
          let timer: ReturnType<typeof setTimeout> | undefined;
          const finish = (error?: Error, aborted = false) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            signal.removeEventListener('abort', abort);
            if (pending.current?.generation === generation) pending.current = null;
            if (!disposed)
              setState({
                status: aborted ? 'idle' : error ? 'failed' : 'loaded',
                generation,
              });
            if (error) reject(error);
            else resolve();
          };
          const abort = () => finish(undefined, true);
          pending.current = { generation, finish };
          signal.addEventListener('abort', abort, { once: true });
          timer = setTimeout(
            () => finish(new Error('Iframe embed load timed out')),
            timeoutMs,
          );
          setState({ status: 'loading', generation });
        });
      },
      window,
      {
        lazy: lazy && retryCount === 0,
        kind: 'iframe',
        warmup: () => preconnectIframeSource(src, target.ownerDocument),
      },
    );
    return () => {
      disposed = true;
      cancel();
      pending.current?.finish(undefined, true);
    };
  }, [targetRef, lazy, retryCount, timeoutMs, src]);

  const finishCurrent = (error?: Error) => {
    // An old detached iframe must never finish a newer retry's queue operation.
    if (pending.current?.generation === state.generation) pending.current.finish(error);
  };
  return {
    started: state.status === 'loading' || state.status === 'loaded',
    loaded: state.status === 'loaded',
    failed: state.status === 'failed',
    generation: state.generation,
    onLoad: () => finishCurrent(),
    onError: () => finishCurrent(new Error('Iframe embed could not be loaded')),
    retry: () => {
      setState((current) => ({ ...current, status: 'idle' }));
      setRetryCount((count) => count + 1);
    },
  };
}
