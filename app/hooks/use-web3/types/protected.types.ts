import type {
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderPaywallsByKey,
} from '~/components/domain/post/renderer/types/post-renderer.types';

export type ProtectedPaywallContentResponse = {
  filesById: RenderFilesById;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: RenderPaywallsByKey;
};
