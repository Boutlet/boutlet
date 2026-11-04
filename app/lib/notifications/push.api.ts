import { safeFetch } from '../fetch';
import type { NativePushState } from '../native/push-bridge';

export const PUSH_NOTIFICATION_KINDS = [
  'POST_MENTION',
  'COMMENT_MENTION',
  'POST_COMMENTED',
  'COMMENT_REPLIED',
  'CHANNEL_CREATED',
  'CHANNEL_JOIN_REQUESTED',
  'CHANNEL_REQUEST_APPROVED',
  'BOUT_PUBLISHED',
  'BOUNTY_OPENED',
  'BOUNTY_SUBMISSIONS_CLOSED',
  'SUBMISSION_RESULT_PUBLISHED',
  'REWARD_FINALIZED',
] as const;
export const PUSH_CATEGORY_KINDS = {
  comments: ['POST_COMMENTED', 'COMMENT_REPLIED'],
  mentions: ['POST_MENTION', 'COMMENT_MENTION'],
  channels: ['CHANNEL_CREATED', 'CHANNEL_JOIN_REQUESTED', 'CHANNEL_REQUEST_APPROVED'],
  recruitments: ['BOUT_PUBLISHED', 'BOUNTY_OPENED', 'BOUNTY_SUBMISSIONS_CLOSED'],
  rewards: ['SUBMISSION_RESULT_PUBLISHED', 'REWARD_FINALIZED'],
} as const satisfies Record<string, readonly (typeof PUSH_NOTIFICATION_KINDS)[number][]>;
export type PushCategory = keyof typeof PUSH_CATEGORY_KINDS;
export type PushPreference = {
  kind: (typeof PUSH_NOTIFICATION_KINDS)[number];
  inAppEnabled: boolean;
  mobilePushEnabled: boolean;
};
export type PushBinding = { id: string; bindingVersion: number; isActive: boolean };
export class PushApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'PushApiError';
  }
}

async function request(path: string, signal: AbortSignal, method = 'GET', body?: object) {
  signal.throwIfAborted();
  const deadline = AbortSignal.timeout(15_000);
  const result = await safeFetch<unknown>(`/api/notifications${path}`, {
    method,
    credentials: 'include',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.any([signal, deadline]),
    ...(body && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  signal.throwIfAborted();
  if (deadline.aborted || !result.ok || !result.data || typeof result.data !== 'object')
    throw new PushApiError('PUSH_REQUEST_FAILED', result.ok ? undefined : result.status);
  return result.data as Record<string, unknown>;
}

/** Accept the legacy seven-kind server during rolling upgrades. Do not invent
 * preferences for unsupported kinds: native omits those category switches. Future
 * server kinds may be ignored only after their envelope is validated. */
function preferences(data: Record<string, unknown>): PushPreference[] {
  if (
    !Array.isArray(data.items) ||
    data.items.length > 100 ||
    data.items.some(
      (item) =>
        !item ||
        typeof item.kind !== 'string' ||
        !/^[A-Z][A-Z0-9_]{0,79}$/.test(item.kind) ||
        typeof item.inAppEnabled !== 'boolean' ||
        typeof item.mobilePushEnabled !== 'boolean',
    ) ||
    new Set(data.items.map((item) => item.kind)).size !== data.items.length
  )
    throw new Error('PUSH_INVALID_RESPONSE');
  const items = data.items.filter((item) =>
    PUSH_NOTIFICATION_KINDS.includes(item.kind),
  ) as PushPreference[];
  if (
    !PUSH_NOTIFICATION_KINDS.slice(0, 7).every((kind) =>
      items.some((item) => item.kind === kind),
    )
  )
    throw new Error('PUSH_INVALID_RESPONSE');
  // An individual category must be complete before it can be edited atomically.
  for (const kinds of Object.values(PUSH_CATEGORY_KINDS)) {
    const present = kinds.filter((kind) =>
      items.some((item) => item.kind === kind),
    ).length;
    if (present > 0 && present !== kinds.length) throw new Error('PUSH_INVALID_RESPONSE');
  }
  return items;
}

export const pushApi = {
  async preferences(signal: AbortSignal) {
    return preferences(await request('/preferences', signal));
  },
  async setPreference(expectedUserId: string, enabled: boolean, signal: AbortSignal) {
    return preferences(
      await request('/preferences', signal, 'PATCH', {
        expectedUserId,
        mobilePushEnabled: enabled,
      }),
    );
  },
  async setCategoryPreference(
    expectedUserId: string,
    category: PushCategory,
    enabled: boolean,
    signal: AbortSignal,
  ) {
    if (!Object.hasOwn(PUSH_CATEGORY_KINDS, category))
      throw new Error('PUSH_INVALID_CATEGORY');
    return preferences(
      await request('/preferences', signal, 'PATCH', {
        expectedUserId,
        kinds: [...PUSH_CATEGORY_KINDS[category]],
        mobilePushEnabled: enabled,
      }),
    );
  },
  async register(
    expectedUserId: string,
    state: NativePushState,
    locale: string,
    signal: AbortSignal,
  ): Promise<PushBinding> {
    const data = await request('/devices', signal, 'POST', {
      expectedUserId,
      installationId: state.installationId,
      expoPushToken: state.expoToken,
      platform: state.platform,
      projectId: state.projectId,
      environment: state.environment,
      permissionStatus: state.permissionStatus,
      locale,
      appVersion: state.appVersion,
      appBuildNumber: state.appBuildNumber,
    });
    if (
      typeof data.id !== 'string' ||
      !Number.isInteger(data.bindingVersion) ||
      Number(data.bindingVersion) < 1 ||
      typeof data.isActive !== 'boolean'
    )
      throw new Error('PUSH_INVALID_RESPONSE');
    return data as PushBinding;
  },
  async revoke(binding: PushBinding, signal: AbortSignal) {
    const data = await request(
      `/devices/${encodeURIComponent(binding.id)}`,
      signal,
      'DELETE',
      {
        bindingVersion: binding.bindingVersion,
      },
    );
    if (data.revoked !== true) throw new Error('PUSH_INVALID_RESPONSE');
  },
  async revokeInstallation(
    expectedUserId: string,
    state: NativePushState,
    signal: AbortSignal,
  ) {
    const data = await request('/devices', signal, 'DELETE', {
      expectedUserId,
      installationId: state.installationId,
      projectId: state.projectId,
      environment: state.environment,
    });
    if (data.revoked !== true) throw new Error('PUSH_INVALID_RESPONSE');
  },
  async resolve(notificationId: string, signal: AbortSignal) {
    const data = await request(`/${encodeURIComponent(notificationId)}/resolve`, signal);
    if (data.notificationId !== notificationId || typeof data.path !== 'string')
      throw new Error('PUSH_INVALID_RESPONSE');
    return data.path;
  },
};
export type PushApi = typeof pushApi;
