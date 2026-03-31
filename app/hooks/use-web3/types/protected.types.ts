import type {
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';

export type ProtectedPaywallContentResponse = {
  filesById: RenderFilesById;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: RenderPaywallsByKey;
};
