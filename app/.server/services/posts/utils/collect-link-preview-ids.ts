import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

type PostWithDocumentAndPaywalls = {
  id?: string;
  document?: { structure?: unknown | null } | null;
  paywalls?: Array<{ structure?: unknown }>;
};

export function collectLinkPreviewIdsFromStructure(
  structure?: PostDocumentV1 | null,
): string[] {
  if (!structure) return [];

  const ids = new Set<string>();

  for (const block of structure.blocks) {
    if (block.type === 'linkPreview' && block.linkPreviewId) {
      ids.add(block.linkPreviewId);
    }
  }

  return [...ids];
}

export function collectLinkPreviewIdsFromPost(
  post: PostWithDocumentAndPaywalls,
): string[] {
  const ids = new Set<string>();

  for (const id of collectLinkPreviewIdsFromStructure(
    post.document?.structure as PostDocumentV1 | null,
  )) {
    ids.add(id);
  }

  for (const paywall of post.paywalls ?? []) {
    for (const id of collectLinkPreviewIdsFromStructure(
      paywall.structure as PostDocumentV1 | null,
    )) {
      ids.add(id);
    }
  }

  return [...ids];
}

export function collectDisplayLinkPreviewIdsFromPost(params: {
  accessiblePost: PostWithDocumentAndPaywalls | null | undefined;
}): string[] {
  if (!params.accessiblePost) {
    return [];
  }

  return collectLinkPreviewIdsFromPost(params.accessiblePost);
}

export function collectDisplayLinkPreviewIdsFromPosts(params: {
  accessiblePosts: PostWithDocumentAndPaywalls[];
}): string[] {
  const ids = new Set<string>();

  for (const post of params.accessiblePosts) {
    for (const linkPreviewId of collectDisplayLinkPreviewIdsFromPost({
      accessiblePost: post,
    })) {
      ids.add(linkPreviewId);
    }
  }

  return [...ids];
}
