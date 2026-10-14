/** Preserve the source identity in the URL; each source has an independent draft slot. */
export function quoteComposePath(postId: string): string {
  return `/compose/quote?${new URLSearchParams({ quotePostId: postId })}`;
}
