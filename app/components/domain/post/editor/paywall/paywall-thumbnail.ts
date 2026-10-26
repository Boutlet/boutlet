/** Legacy drafts may store JSON null for an absent public preview image. Read
 * only known fields here while retaining the original JSON in the settings form. */
export function parsePaywallThumbnail(raw: string): { fileId?: string; url?: string } {
  try {
    const value: unknown = JSON.parse(raw || '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    const record = value as Record<string, unknown>;
    return {
      ...(typeof record.fileId === 'string' && record.fileId
        ? { fileId: record.fileId }
        : {}),
      ...(typeof record.url === 'string' && record.url ? { url: record.url } : {}),
    };
  } catch {
    return {};
  }
}
