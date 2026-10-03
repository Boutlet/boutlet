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

type QueuedCreation = {
  start: () => void;
  cancel: () => void;
};
type CreationQueue = { active: number; waiting: QueuedCreation[] };
const creationQueues = new WeakMap<XWidgets, CreationQueue>();
const MAX_CONCURRENT_WIDGETS = 3;

function drain(queue: CreationQueue) {
  while (queue.active < MAX_CONCURRENT_WIDGETS && queue.waiting.length) {
    const entry = queue.waiting.shift()!;
    queue.active++;
    entry.start();
  }
}

/** Bound concurrent generations, render time and cancellation, including queued posts. */
export function createXPostWidget(
  widgets: XWidgets,
  statusId: string,
  target: HTMLElement,
  options: XWidgetOptions,
  signal: AbortSignal,
  timeoutMs = 15_000,
): Promise<HTMLElement> {
  if (!buildXPostUrl(statusId)) return Promise.reject(new Error('Invalid X post ID'));
  if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));
  let queue = creationQueues.get(widgets);
  if (!queue) {
    queue = { active: 0, waiting: [] };
    creationQueues.set(widgets, queue);
  }
  const currentQueue = queue;
  return new Promise((resolve, reject) => {
    let started = false;
    let consumerSettled = false;
    let released = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settleConsumer = (element?: HTMLElement, error?: unknown) => {
      if (consumerSettled) return;
      consumerSettled = true;
      signal.removeEventListener('abort', aborted);
      if (error) reject(error);
      else if (!element) reject(new Error('X post is unavailable'));
      else resolve(element);
    };
    const release = () => {
      if (released) return;
      released = true;
      if (timer) clearTimeout(timer);
      currentQueue.active--;
      drain(currentQueue);
    };
    const finishGeneration = (element?: HTMLElement, error?: unknown) => {
      if (released) return;
      settleConsumer(element, error);
      release();
    };
    const aborted = () => {
      settleConsumer(undefined, new DOMException('Aborted', 'AbortError'));
      if (!started) {
        const index = currentQueue.waiting.indexOf(entry);
        if (index >= 0) currentQueue.waiting.splice(index, 1);
      }
      // The SDK cannot cancel createTweet. Its active slot remains occupied until
      // the native operation settles or times out, even after the caller unmounts.
    };
    const entry: QueuedCreation = {
      cancel: aborted,
      start() {
        started = true;
        if (signal.aborted) {
          settleConsumer(undefined, new DOMException('Aborted', 'AbortError'));
          release();
          return;
        }
        timer = setTimeout(
          () => finishGeneration(undefined, new Error('X post render timed out')),
          timeoutMs,
        );
        try {
          Promise.resolve(widgets.createTweet(statusId, target, options)).then(
            (element) => finishGeneration(element),
            (error) => finishGeneration(undefined, error),
          );
        } catch (error) {
          finishGeneration(undefined, error);
        }
      },
    };
    signal.addEventListener('abort', entry.cancel, { once: true });
    currentQueue.waiting.push(entry);
    drain(currentQueue);
  });
}
