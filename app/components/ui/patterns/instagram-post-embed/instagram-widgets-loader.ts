import { parseInstagramPostUrl } from '~/common/utils/instagram-post-url';

export const INSTAGRAM_WIDGETS_SCRIPT_URL = 'https://www.instagram.com/embed.js';
const SCRIPT_SELECTOR = 'script[src="https://www.instagram.com/embed.js"]';

/** Official Instagram and Threads SDKs share a composed instgrm.Embeds process function. */
export type InstagramWidgets = {
  registeredEmbedSDKs?: { instagram?: boolean; [provider: string]: boolean | undefined };
  process: () => void;
};
type InstagramWindow = Window & { instgrm?: { Embeds?: InstagramWidgets } };
const loads = new WeakMap<Window, Promise<InstagramWidgets>>();
const sequences = new WeakMap<Window, number>();

function readySdk(browser: Window) {
  const sdk = (browser as InstagramWindow).instgrm?.Embeds;
  return sdk?.registeredEmbedSDKs?.instagram === true && typeof sdk.process === 'function'
    ? sdk
    : undefined;
}

/** Load once per document. Threads registration alone does not imply Instagram readiness. */
export function loadInstagramWidgets(
  browser: Window = window,
  timeoutMs = 15_000,
): Promise<InstagramWidgets> {
  const ready = readySdk(browser);
  if (ready) return Promise.resolve(ready);
  const pending = loads.get(browser);
  if (pending) return pending;
  const promise = new Promise<InstagramWidgets>((resolve, reject) => {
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
      reject(new Error('Instagram widgets could not be loaded'));
    };
    const timer = setTimeout(failed, timeoutMs);
    script.addEventListener('load', loaded);
    script.addEventListener('error', failed);
    if (!existing) {
      script.async = true;
      script.src = INSTAGRAM_WIDGETS_SCRIPT_URL;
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

export type InstagramWidgetOptions = { title: string };

function matchesPostFrame(frame: HTMLIFrameElement, url: string) {
  try {
    const source = new URL(frame.src);
    return (
      source.origin === 'https://www.instagram.com' &&
      source.pathname === `${new URL(url).pathname}embed/captioned/`
    );
  } catch {
    return false;
  }
}

/** Only build the verified SDK's fixed blockquote markup. No provider/user HTML is executed. */
export function createInstagramPostWidget(
  widgets: InstagramWidgets,
  url: string,
  target: HTMLElement,
  options: InstagramWidgetOptions,
  signal: AbortSignal,
  browser: Window = window,
  timeoutMs = 15_000,
): Promise<HTMLIFrameElement> {
  const post = parseInstagramPostUrl(url);
  if (!post) return Promise.reject(new Error('Invalid Instagram post URL'));
  if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));
  return new Promise((resolve, reject) => {
    const sequence = (sequences.get(browser) ?? 0) + 1;
    sequences.set(browser, sequence);
    const quote = browser.document.createElement('blockquote');
    quote.id = `boutlet-instagram-payload-${sequence}`;
    quote.className = 'instagram-media';
    quote.setAttribute('data-instgrm-permalink', post.url);
    quote.setAttribute('data-instgrm-version', '14');
    quote.setAttribute('data-instgrm-captioned', '');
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
        // The SDK removes its payload during MOUNTED; removing it early races its handler.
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
        // Normalize the official frame's minimum width so small cards do not overflow.
        frame.style.width = '100%';
        frame.style.minWidth = '0';
        frame.style.margin = '0';
        resizeObserver?.observe(frame);
      }
      // MOUNTED removes the payload and marks the frame; MEASURE supplies its natural height.
      if (
        /(?:^|\s)instagram-media-rendered(?:\s|$)/.test(frame.className) &&
        frame.getBoundingClientRect().height >= 100
      )
        finish();
    };
    const aborted = () => finish(new DOMException('Aborted', 'AbortError'));
    const mutationObserver = MutationObserverClass
      ? new MutationObserverClass(check)
      : undefined;
    const resizeObserver = ResizeObserverClass
      ? new ResizeObserverClass(check)
      : undefined;
    const timer = setTimeout(
      () => finish(new Error('Instagram post render timed out')),
      timeoutMs,
    );
    signal.addEventListener('abort', aborted, { once: true });
    mutationObserver?.observe(target, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['height', 'style', 'src', 'class'],
    });
    target.appendChild(quote);
    try {
      // The official SDK owns its three-widget queue and cross-origin height messages.
      widgets.process();
      check();
    } catch (error) {
      finish(error instanceof Error ? error : new Error('Instagram post is unavailable'));
    }
  });
}
