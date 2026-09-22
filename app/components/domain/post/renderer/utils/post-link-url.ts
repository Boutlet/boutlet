export function getPostLinkHref(value: string): string | undefined {
  const href = value.trim();
  if (!href) return undefined;
  try {
    const url = new URL(href, 'https://boutlet.invalid');
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)
      ? href
      : undefined;
  } catch {
    return undefined;
  }
}
