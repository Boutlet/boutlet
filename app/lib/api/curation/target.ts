/** A bare post ID preserves the original post transaction storage keys. */
export type CurationTarget = string | { serviceId: string };

export function curationApiPath(target: CurationTarget) {
  return typeof target === 'string'
    ? `/api/posts/${encodeURIComponent(target)}/curation`
    : `/api/services/${encodeURIComponent(target.serviceId)}/curation`;
}

export function curationStorageId(target: CurationTarget) {
  return typeof target === 'string' ? target : `service:${target.serviceId}`;
}
