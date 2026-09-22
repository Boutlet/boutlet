import type { CodeHighlightLanguage } from './code-highlight-config';

export type CodeHighlightWorkerRequest = {
  type: 'highlight';
  id: number;
  code: string;
  language: CodeHighlightLanguage;
};

export type CodeHighlightWorkerResponse = {
  type: 'highlighted';
  id: number;
  html: string | null;
};

export type CodeHighlightRequest = {
  promise: Promise<string | null>;
  cancel: () => void;
};

/** Small transport boundary keeps the scheduler independent of browser globals. */
export type CodeHighlightWorkerPort = {
  postMessage: (message: CodeHighlightWorkerRequest) => void;
  onMessage: (listener: (message: unknown) => void) => () => void;
  onFailure: (listener: () => void) => () => void;
  terminate: () => void;
};

type HighlightInput = Pick<CodeHighlightWorkerRequest, 'code' | 'language'> & {
  key: string;
};

type Subscriber = {
  resolve: (html: string | null) => void;
};

type Task = HighlightInput & {
  id: number;
  subscribers: Set<Subscriber>;
  cancelDeadline?: () => void;
};

type CacheEntry = { html: string | null; cost: number };

export type CodeHighlightBrokerOptions = {
  createWorker: () => CodeHighlightWorkerPort | null;
  defer?: (callback: () => void) => void;
  deadline?: (callback: () => void, milliseconds: number) => () => void;
  timeoutMs?: number;
  maxQueuedTasks?: number;
  maxCacheEntries?: number;
  maxCacheCharacters?: number;
};

const defaultDeadline = (callback: () => void, milliseconds: number) => {
  const timer = setTimeout(callback, milliseconds);
  return () => clearTimeout(timer);
};

function isResponse(value: unknown): value is CodeHighlightWorkerResponse {
  if (!value || typeof value !== 'object') return false;
  const message = value as Partial<CodeHighlightWorkerResponse>;
  return (
    message.type === 'highlighted' &&
    Number.isSafeInteger(message.id) &&
    (message.html === null || typeof message.html === 'string')
  );
}

/** One worker, one active job. A failing job is never automatically retried. */
export function createCodeHighlightBroker({
  createWorker,
  defer = queueMicrotask,
  deadline = defaultDeadline,
  timeoutMs = 8_000,
  maxQueuedTasks = 16,
  maxCacheEntries = 32,
  maxCacheCharacters = 1_000_000,
}: CodeHighlightBrokerOptions) {
  const tasks = new Map<string, Task>();
  const queue: Task[] = [];
  const cache = new Map<string, CacheEntry>();
  let cacheCharacters = 0;
  let nextId = 1;
  let current: Task | null = null;
  let worker: { port: CodeHighlightWorkerPort; unsubscribe: () => void } | null = null;
  let pumpScheduled = false;
  let unavailable = false;

  function cacheResult(key: string, html: string | null) {
    const previous = cache.get(key);
    if (previous) {
      cacheCharacters -= previous.cost;
      cache.delete(key);
    }
    const cost = key.length + (html?.length ?? 0);
    if (maxCacheEntries <= 0 || cost > maxCacheCharacters) return;
    cache.set(key, { html, cost });
    cacheCharacters += cost;
    while (cache.size > maxCacheEntries || cacheCharacters > maxCacheCharacters) {
      const oldest = cache.entries().next().value as [string, CacheEntry] | undefined;
      if (!oldest) break;
      cache.delete(oldest[0]);
      cacheCharacters -= oldest[1].cost;
    }
  }

  function stopWorker() {
    const previous = worker;
    worker = null;
    if (!previous) return;
    try {
      previous.unsubscribe();
    } catch {
      // Teardown still has to settle subscribers when the transport has already failed.
    }
    try {
      previous.port.terminate();
    } catch {
      // A previously terminated transport has no more useful work to preserve.
    }
  }

  function finishTask(task: Task, html: string | null, remember: boolean) {
    task.cancelDeadline?.();
    task.cancelDeadline = undefined;
    tasks.delete(task.key);
    const index = queue.indexOf(task);
    if (index !== -1) queue.splice(index, 1);
    if (current === task) current = null;
    if (remember) cacheResult(task.key, html);
    for (const subscriber of task.subscribers) subscriber.resolve(html);
    task.subscribers.clear();
  }

  // An unavailable worker bundle cannot be repaired by retrying every visible code block.
  function disable() {
    unavailable = true;
    stopWorker();
    for (const task of [...tasks.values()]) finishTask(task, null, false);
  }

  function schedulePump() {
    if (pumpScheduled || unavailable) return;
    pumpScheduled = true;
    defer(() => {
      pumpScheduled = false;
      pump();
    });
  }

  function ensureWorker() {
    if (worker) return worker.port;
    let port: CodeHighlightWorkerPort | null = null;
    try {
      port = createWorker();
      if (!port) {
        disable();
        return null;
      }
      const activePort = port;
      worker = { port: activePort, unsubscribe: () => {} };
      const removeMessage = activePort.onMessage((message) => {
        if (worker?.port !== activePort || !current) return;
        if (!isResponse(message)) {
          disable();
          return;
        }
        // A late message must never complete a newer job or populate its cache entry.
        if (message.id !== current.id) return;
        finishTask(current, message.html, true);
        schedulePump();
      });
      const removeFailure = activePort.onFailure(() => {
        if (worker?.port === activePort) disable();
      });
      worker.unsubscribe = () => {
        removeMessage();
        removeFailure();
      };
      return activePort;
    } catch {
      // A constructor or event subscription can throw when workers are blocked.
      if (!worker && port) port.terminate();
      disable();
      return null;
    }
  }

  function pump() {
    if (unavailable || current) return;
    const task = queue.shift();
    if (!task) return;
    current = task;
    const port = ensureWorker();
    if (!port || current !== task) return;
    task.cancelDeadline = deadline(() => {
      if (current !== task) return;
      // Termination also interrupts a grammar that has stopped yielding to its event loop.
      stopWorker();
      finishTask(task, null, true);
      schedulePump();
    }, timeoutMs);
    try {
      port.postMessage({
        type: 'highlight',
        id: task.id,
        code: task.code,
        language: task.language,
      });
    } catch {
      disable();
    }
  }

  function immediate(html: string | null): CodeHighlightRequest {
    let resolve: Subscriber['resolve'];
    const promise = new Promise<string | null>((complete) => {
      resolve = complete;
    });
    defer(() => resolve(html));
    return { promise, cancel: () => resolve(null) };
  }

  function request(input: HighlightInput): CodeHighlightRequest {
    const cached = cache.get(input.key);
    if (cached) {
      cache.delete(input.key);
      cache.set(input.key, cached);
      return immediate(cached.html);
    }
    if (unavailable) return immediate(null);
    let task = tasks.get(input.key);
    if (!task) {
      if (queue.length >= maxQueuedTasks) return immediate(null);
      task = { ...input, id: nextId++, subscribers: new Set() };
      tasks.set(input.key, task);
      queue.push(task);
    }
    const requestedTask = task;
    let settled = false;
    let subscriber: Subscriber;
    const promise = new Promise<string | null>((resolve) => {
      subscriber = {
        resolve: (html) => {
          settled = true;
          resolve(html);
        },
      };
      requestedTask.subscribers.add(subscriber);
    });
    schedulePump();
    return {
      promise,
      cancel: () => {
        if (settled) return;
        requestedTask.subscribers.delete(subscriber);
        subscriber.resolve(null);
        if (requestedTask.subscribers.size > 0) return;
        if (current === requestedTask) stopWorker();
        finishTask(requestedTask, null, false);
        schedulePump();
      },
    };
  }

  return {
    request,
    dispose: () => {
      disable();
      cache.clear();
      cacheCharacters = 0;
    },
  };
}
