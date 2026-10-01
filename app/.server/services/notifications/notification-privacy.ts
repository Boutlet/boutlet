/** Strip private emails from stored notification JSON, including legacy snapshots. */
export function sanitizeNotificationTemplateData<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeNotificationTemplateData(item)) as T;
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== 'email')
        .map(([key, entry]) => [key, sanitizeNotificationTemplateData(entry)]),
    ) as T;
  }
  return value;
}
