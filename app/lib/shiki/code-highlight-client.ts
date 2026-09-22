import {
  type CodeHighlightRequest,
  type CodeHighlightWorkerPort,
  createCodeHighlightBroker,
} from './code-highlight-broker';
import {
  canHighlightCode,
  getCodeHighlightKey,
  normalizeCodeLanguage,
} from './code-highlight-config';

function createBrowserWorker(): CodeHighlightWorkerPort | null {
  if (typeof Worker === 'undefined') return null;
  const worker = new Worker(new URL('./code-highlight.worker.ts', import.meta.url), {
    type: 'module',
    name: 'boutlet-code-highlight',
  });
  return {
    postMessage: (message) => worker.postMessage(message),
    terminate: () => worker.terminate(),
    onMessage: (listener) => {
      const handleMessage = (event: MessageEvent<unknown>) => listener(event.data);
      worker.addEventListener('message', handleMessage);
      return () => worker.removeEventListener('message', handleMessage);
    },
    onFailure: (listener) => {
      const handleError = (event: Event) => {
        event.preventDefault();
        listener();
      };
      worker.addEventListener('error', handleError);
      worker.addEventListener('messageerror', handleError);
      return () => {
        worker.removeEventListener('error', handleError);
        worker.removeEventListener('messageerror', handleError);
      };
    },
  };
}

// Importing this module is SSR-safe; its worker is created only after an eligible request.
const broker = createCodeHighlightBroker({ createWorker: createBrowserWorker });

if (import.meta.hot) import.meta.hot.dispose(() => broker.dispose());

export function requestCodeHighlight(
  code: string,
  language?: string,
): CodeHighlightRequest {
  if (!canHighlightCode(code, language))
    return { promise: Promise.resolve(null), cancel: () => {} };
  return broker.request({
    code,
    language: normalizeCodeLanguage(language),
    key: getCodeHighlightKey(code, language),
  });
}
