const ID = '[A-Za-z0-9_-]{1,64}';
const rules: Array<[RegExp, string[]]> = [
  [new RegExp(`^service-workspaces/${ID}/compose-draft$`), ['POST']],
  [/^outlet\/purchases$/, ['GET']],
  [new RegExp(`^outlet/purchases/(?:sections|services)/${ID}$`), ['GET']],
  [new RegExp(`^x402/services/${ID}/runs$`), ['POST']],
  [new RegExp(`^x402/service-requests/${ID}$`), ['GET']],
  [new RegExp(`^service-workspaces/${ID}(?:/events|/history|/result)?$`), ['GET']],
  [new RegExp(`^x402/service-requests/${ID}/events$`), ['GET']],
  [/^services$/, ['GET']],
  [new RegExp(`^services/${ID}$`), ['GET']],
  [/^service-orders$/, ['GET', 'POST']],
  [/^service-runs$/, ['GET', 'POST']],
  [/^service-entitlements$/, ['GET']],
  [/^service-results$/, ['GET']],
  [new RegExp(`^service-results/${ID}$`), ['GET']],
  [new RegExp(`^service-runs/${ID}(?:/result)?$`), ['GET']],
  [new RegExp(`^service-runs/${ID}/cancel$`), ['POST']],
  [new RegExp(`^service-orders/${ID}$`), ['GET']],
  [new RegExp(`^service-orders/${ID}/(?:payment|refund-requests)$`), ['POST']],
  [/^seller\/services$/, ['GET', 'POST']],
  [/^seller\/service-registration-draft$/, ['GET', 'POST']],
  [/^seller\/service-introduction-preview$/, ['POST']],
  [/^seller\/service-registration-draft\/delete$/, ['POST']],
  [new RegExp(`^seller/services/${ID}$`), ['GET']],
  [new RegExp(`^seller/services/${ID}/versions$`), ['POST']],
  [new RegExp(`^seller/services/${ID}/submit$`), ['POST']],
  [new RegExp(`^seller/services/${ID}/permissions$`), ['GET', 'POST']],
];

/** The proxy is intentionally not a generic forwarding endpoint. */
export function isServiceApiPath(path: string, method: string) {
  return rules.some(
    ([pattern, methods]) => pattern.test(path) && methods.includes(method),
  );
}

export function serviceResourcePath(path: string) {
  if (!isServiceApiPath(path, 'GET') && !isServiceApiPath(path, 'POST'))
    throw new Error('Invalid service route');
  return `/resources/paid-services/${path}`;
}

export function normalizePaidServiceReference(
  value: unknown,
): { serviceId: string; planId?: string } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  const pattern = /^[A-Za-z0-9_-]{1,64}$/;
  if (typeof data.serviceId !== 'string' || !pattern.test(data.serviceId)) return null;
  if (
    data.planId != null &&
    data.planId !== '' &&
    (typeof data.planId !== 'string' || !pattern.test(data.planId))
  )
    return null;
  return {
    serviceId: data.serviceId,
    ...(data.planId ? { planId: data.planId as string } : {}),
  };
}

export function paidServicePath(value: unknown): string | null {
  const reference = normalizePaidServiceReference(value);
  return reference
    ? `/services/${reference.serviceId}${reference.planId ? `?plan=${reference.planId}` : ''}`
    : null;
}
