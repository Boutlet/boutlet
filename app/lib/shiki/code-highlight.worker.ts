import { highlightCode } from './code-highlight';
import type {
  CodeHighlightWorkerRequest,
  CodeHighlightWorkerResponse,
} from './code-highlight-broker';
import { canHighlightCode, normalizeCodeLanguage } from './code-highlight-config';

const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  postMessage: (message: CodeHighlightWorkerResponse) => void;
};

scope.onmessage = (event) => {
  const request = event.data as Partial<CodeHighlightWorkerRequest> | null;
  if (!request || request.type !== 'highlight' || !Number.isSafeInteger(request.id))
    return;
  const id = request.id as number;
  if (
    typeof request.code !== 'string' ||
    typeof request.language !== 'string' ||
    !canHighlightCode(request.code, request.language)
  ) {
    scope.postMessage({ type: 'highlighted', id, html: null });
    return;
  }
  void highlightCode(request.code, normalizeCodeLanguage(request.language))
    .then((html) => scope.postMessage({ type: 'highlighted', id, html }))
    .catch(() => scope.postMessage({ type: 'highlighted', id, html: null }));
};
