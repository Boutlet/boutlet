import type { HandledError } from '~/common/types/common.types';

export function assertFileAllowed(file: File, accept?: string[], maxSizeBytes?: number) {
  if (accept?.length && !accept.includes(file.type)) {
    throw new Error(`Unsupported file type: ${file.type}`);
  }
  if (maxSizeBytes != null && file.size > maxSizeBytes) {
    throw new Error(`File too large: ${file.size} bytes`);
  }
}

export function getErrorMessage(error: HandledError | undefined, fallback: string) {
  return error?.error?.message || fallback;
}
