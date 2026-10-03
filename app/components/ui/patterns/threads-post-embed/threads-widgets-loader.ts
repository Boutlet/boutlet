import { parseThreadsPostUrl } from '~/common/utils/threads-post-url';

export const THREADS_WIDGETS_SCRIPT_URL = 'https://www.threads.com/embed.js';
const SCRIPT_SELECTOR =
  'script[src="https://www.threads.com/embed.js"], script[src="https://www.threads.net/embed.js"]';

/** The official Threads SDK shares instgrm.Embeds with Instagram; registration distinguishes it. */
export type ThreadsWidgets = {
  registeredEmbedSDKs?: { threads?: boolean; [provider: string]: boolean | undefined };
  process: () => void;
};
type ThreadsWindow = Window & { instgrm?: { Embeds?: ThreadsWidgets } };
const loads = new WeakMap<Window, Promise<ThreadsWidgets>>();
const sequences = new WeakMap<Window, number>();

function readySdk(browser: Window) {
  const sdk = (browser as ThreadsWindow).instgrm?.Embeds;
  return sdk?.registeredEmbedSDKs?.threads === true && typeof sdk.process === 'function'
    ? sdk
    : undefined;
}

/** Load once per document. Instagram's process function alone does not imply Threads readiness. */
export function loadThreadsWidgets(
  browser: Window = window,
  timeoutMs = 15_000,
): Promise<ThreadsWidgets> {
  const ready = readySdk(browser);
  if (ready) return Promise.resolve(ready);
  const pending = loads.get(browser);
  if (pending) return pending;
  const promise = new Promise<ThreadsWidgets>((resolve, reject) => {
    const document = browser.document;
    const existing = document.querySelector<HTMLScriptElement>(SCRIPT_SELECTOR);
    const script = existing ?? document.createElement('script');
    let settled = false;
    const cleanup = () => {
      clearTimeout(timer);
      script.removeEventListener('load', loaded);
      script.removeEventListener('error', failed);
    };
    const loaded = () => {
      const sdk = readySdk(browser);
      if (!sdk || settled) return;
      settled = true;
      cleanup();
      resolve(sdk);
    };
    const failed = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (!existing) script.remove();
      reject(new Error('Threads widgets could not be loaded'));
    };
    const timer = setTimeout(failed, timeoutMs);
    script.addEventListener('load', loaded);
    script.addEventListener('error', failed);
    if (!existing) {
      script.async = true;
      script.src = THREADS_WIDGETS_SCRIPT_URL;
      script.charset = 'utf-8';
      document.head.appendChild(script);
    }
    loaded();
  });
  loads.set(browser, promise);
  void promise.catch(() => {
    if (loads.get(browser) === promise) loads.delete(browser);
  });
  return promise;
}

export type ThreadsWidgetOptions = { theme: 'light' | 'dark'; title: string };

function matchesPostFrame(frame: HTMLIFrameElement, url: string) {
  try {
    const source = new URL(frame.src);
    return (
      source.origin === 'https://www.threads.com' &&
      source.pathname === `${new URL(url).pathname}/embed/`
    );
  } catch {
    return false;
  }
}

/** Only build the verified SDK's fixed blockquote markup. No provider/user HTML is executed. */
export function createThreadsPostWidget(
  widgets: ThreadsWidgets,
  url: string,
  target: HTMLElement,
  options: ThreadsWidgetOptions,
  signal: AbortSignal,
  browser: Window = window,
  timeoutMs = 15_000,
): Promise<HTMLIFrameElement> {
  const post = parseThreadsPostUrl(url);
  if (!post) return Promise.reject(new Error('Invalid Threads post URL'));
  if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));
  return new Promise((resolve, reject) => {
    const sequence = (sequences.get(browser) ?? 0) + 1;
    sequences.set(browser, sequence);
    const quote = browser.document.createElement('blockquote');
    quote.id = `boutlet-threads-payload-${sequence}`;
    quote.className = 'text-post-media';
    quote.setAttribute('data-text-post-permalink', post.url);
    quote.setAttribute('data-theme', options.theme);
    quote.style.margin = '0';
    quote.style.width = '100%';
    let frame: HTMLIFrameElement | undefined;
    let settled = false;
    const MutationObserverClass = (
      browser as Window & { MutationObserver?: typeof MutationObserver }
    ).MutationObserver;
    const ResizeObserverClass = (
      browser as Window & { ResizeObserver?: typeof ResizeObserver }
    ).ResizeObserver;
    const cleanup = () => {
      clearTimeout(timer);
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
      signal.removeEventListener('abort', aborted);
    };
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) {
        quote.remove();
        frame?.remove();
        reject(error);
      } else {
        quote.remove();
        resolve(frame!);
      }
    };
    const check = () => {
      if (settled) return;
      if (!frame) {
        const candidate = target.querySelector<HTMLIFrameElement>('iframe');
        if (!candidate || !matchesPostFrame(candidate, post.url)) return;
        frame = candidate;
        frame.setAttribute('title', options.title);
        // The SDK subtracts 2px and enforces a minimum width; keep card and source aligned.
        frame.style.width = '100%';
        frame.style.minWidth = '0';
        frame.style.margin = '0';
        resizeObserver?.observe(frame);
      }
      // SDK frames start at 0px and receive their final height via its own secure postMessage handler.
      if (frame.getBoundingClientRect().height >= 100) finish();
    };
    const aborted = () => finish(new DOMException('Aborted', 'AbortError'));
    const mutationObserver = MutationObserverClass
      ? new MutationObserverClass(check)
      : undefined;
    const resizeObserver = ResizeObserverClass
      ? new ResizeObserverClass(check)
      : undefined;
    const timer = setTimeout(
      () => finish(new Error('Threads post render timed out')),
      timeoutMs,
    );
    signal.addEventListener('abort', aborted, { once: true });
    mutationObserver?.observe(target, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['height', 'style', 'src'],
    });
    target.appendChild(quote);
    try {
      // The official SDK owns its three-widget queue and cross-origin height messages.
      widgets.process();
      check();
    } catch (error) {
      finish(error instanceof Error ? error : new Error('Threads post is unavailable'));
    }
  });
}
