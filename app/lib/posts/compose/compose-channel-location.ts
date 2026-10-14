type ComposeLocation = { pathname: string; search: string; hash: string };

export function composeChannelSearch(search: string, slug: string | null): string {
  const params = new URLSearchParams(search);
  if (slug) params.set('channelSlug', slug);
  else params.delete('channelSlug');
  const query = params.toString();
  return query ? `?${query}` : '';
}

/** A destination change keeps the current editor mounted and cannot discard text. */
export function isComposeChannelNavigation(
  current: ComposeLocation,
  next: ComposeLocation,
): boolean {
  if (
    !['/compose', '/compose/signal', '/compose/quote'].includes(current.pathname) ||
    current.pathname !== next.pathname ||
    current.hash !== next.hash
  )
    return false;
  return (
    composeChannelSearch(current.search, null) === composeChannelSearch(next.search, null)
  );
}
