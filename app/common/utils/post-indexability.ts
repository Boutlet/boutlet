/** Anonymous eligibility shared by SSR/API metadata and the sitemap public filter. */
export function isPublicIndexablePost(post: {
  status: string;
  visibility: string;
  publishedAt: unknown;
  deletedAt?: unknown;
  author: { isActive: boolean; deletedAt?: unknown };
  channel: {
    status: string;
    visibility: string;
    linkOnly: boolean;
    deletedAt?: unknown;
  } | null;
}): boolean {
  return (
    post.status === 'PUBLISHED' &&
    post.visibility === 'PUBLIC' &&
    Boolean(post.publishedAt) &&
    !post.deletedAt &&
    post.author.isActive &&
    !post.author.deletedAt &&
    (!post.channel ||
      (post.channel.status === 'ACTIVE' &&
        ['PUBLIC', 'SYSTEM'].includes(post.channel.visibility) &&
        !post.channel.linkOnly &&
        !post.channel.deletedAt))
  );
}
