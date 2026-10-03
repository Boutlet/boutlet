import { buildXPostUrl } from '~/common/utils/x-post-url';

export const X_WIDGETS_SCRIPT_URL = 'https://platform.x.com/widgets.js';
const SCRIPT_SELECTOR =
  'script[src="https://platform.x.com/widgets.js"], script[src="https://platform.twitter.com/widgets.js"]';

export type XWidgetOptions = {
  theme: 'light' | 'dark';
  lang: string;
  conversation: 'none' | 'all';
  dnt: boolean;
  align: 'center';
};
export type XWidgets = {
  createTweet: (
    id: string,
    target: HTMLElement,
    options: XWidgetOptions,
  ) => Promise<HTMLElement | undefined>;
};
type XSdk = { widgets?: XWidgets; ready?: (callback: (sdk: XSdk) => void) => void };
type XWindow = Window & { twttr?: XSdk };
const loads = new WeakMap<Window, Promise<XWidgets>>();

/** One SDK per browser document. Widget unmounts never remove the shared script. */
export function loadXWidgets(
  browser: Window = window,
  timeoutMs = 15_000,
): Promise<XWidgets> {
  const sdkWindow = browser as XWindow;
  if (typeof sdkWindow.twttr?.widgets?.createTweet === 'function')
    return Promise.resolve(sdkWindow.twttr.widgets);
  const existingLoad = loads.get(browser);
  if (existingLoad) return existingLoad;
  const promise = new Promise<XWidgets>((resolve, reject) => {
    const document = browser.document;
    const existingScript = document.querySelector<HTMLScriptElement>(SCRIPT_SELECTOR);
    const script = existingScript ?? document.createElement('script');
    let settled = false;
    const cleanup = () => {
      clearTimeout(timer);
      script.removeEventListener('load', ready);
      script.removeEventListener('error', failed);
    };
    const finish = (widgets: XWidgets) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(widgets);
    };
    const failed = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (!existingScript) script.remove();
      reject(new Error('X widgets could not be loaded'));
    };
    const ready = () => {
      const sdk = sdkWindow.twttr;
      if (typeof sdk?.widgets?.createTweet === 'function') finish(sdk.widgets);
      else
        sdk?.ready?.((loaded) => {
          if (typeof loaded.widgets?.createTweet === 'function') finish(loaded.widgets);
        });
    };
    const timer = setTimeout(failed, timeoutMs);
    script.addEventListener('load', ready);
    script.addEventListener('error', failed);
    if (!existingScript) {
      script.async = true;
      script.src = X_WIDGETS_SCRIPT_URL;
      script.charset = 'utf-8';
      document.head.appendChild(script);
    }
    ready();
  });
  loads.set(browser, promise);
  void promise.catch(() => {
    if (loads.get(browser) === promise) loads.delete(browser);
  });
  return promise;
}

/** Bound render time and cancellation, including providers that never settle. */
export function createXPostWidget(
  widgets: XWidgets,
  statusId: string,
  target: HTMLElement,
  options: XWidgetOptions,
  signal: AbortSignal,
  timeoutMs = 15_000,
): Promise<HTMLElement> {
  return new Promise((resolve, reject) => {
    if (!buildXPostUrl(statusId)) {
      reject(new Error('Invalid X post ID'));
      return;
    }
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    let settled = false;
    const finish = (element?: HTMLElement, error?: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', aborted);
      if (error) reject(error);
      else if (!element) reject(new Error('X post is unavailable'));
      else resolve(element);
    };
    const aborted = () => finish(undefined, new DOMException('Aborted', 'AbortError'));
    const timer = setTimeout(
      () => finish(undefined, new Error('X post render timed out')),
      timeoutMs,
    );
    signal.addEventListener('abort', aborted, { once: true });
    try {
      Promise.resolve(widgets.createTweet(statusId, target, options)).then(
        (element) => finish(element),
        (error) => finish(undefined, error),
      );
    } catch (error) {
      finish(undefined, error);
    }
  });
}
