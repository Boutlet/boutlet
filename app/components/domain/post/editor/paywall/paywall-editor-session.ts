export type PaywallEditorSession = {
  viewerId: string;
  generation: number;
};

export function paywallCapabilitiesQueryKey(scope: PaywallEditorSession) {
  return ['paywall-capabilities', scope.viewerId, scope.generation] as const;
}

export function paywallEditorSessionKey(scope: PaywallEditorSession) {
  return JSON.stringify(paywallCapabilitiesQueryKey(scope));
}

/** A previous session’s settings or upload cannot commit into a replacement compose session. */
export function assertPaywallEditorSession(
  expected: PaywallEditorSession,
  currentScopeKey: string,
  actual: { generation: number; session: { viewerId: string | null } | null },
) {
  if (
    !expected.viewerId ||
    currentScopeKey !== paywallEditorSessionKey(expected) ||
    actual.generation !== expected.generation ||
    (actual.session && actual.session.viewerId !== expected.viewerId)
  )
    throw new DOMException('Editor session changed', 'AbortError');
}
