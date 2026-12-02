import type { PostLocalizationInput } from '~/common/utils/post-localization';
import { projectPostPreviewI18n } from '~/common/utils/post-preview-i18n';

export type PaywallFreeUnlockFields = {
  freeUnlockEnabled?: boolean;
  freeUnlockDelaySec?: number | null;
  freeUnlockAt?: Date | null;
};

type PaywallAccessRow = {
  userId: string;
  isActive: boolean;
  expiresAt: Date | null;
  revokedAt: Date | null;
};

const MAX_FREE_UNLOCK_DELAY_SEC = 365 * 24 * 60 * 60;

export function parseFreeUnlockDelaySec(
  enabled: boolean | undefined | null,
  delaySec: number | undefined | null,
): { freeUnlockEnabled: boolean; freeUnlockDelaySec: number | null } {
  const freeUnlockEnabled = enabled === true;

  if (!freeUnlockEnabled) {
    return { freeUnlockEnabled: false, freeUnlockDelaySec: null };
  }

  if (delaySec == null || !Number.isInteger(delaySec) || delaySec <= 0) {
    throw new Error(
      'freeUnlockDelaySec must be a positive integer when freeUnlockEnabled is true',
    );
  }

  if (delaySec > MAX_FREE_UNLOCK_DELAY_SEC) {
    throw new Error(
      `freeUnlockDelaySec cannot exceed ${MAX_FREE_UNLOCK_DELAY_SEC} seconds`,
    );
  }

  return { freeUnlockEnabled: true, freeUnlockDelaySec: delaySec };
}

export function isScheduleUnlocked(
  paywall: PaywallFreeUnlockFields,
  now: Date = new Date(),
): boolean {
  return (
    paywall.freeUnlockEnabled === true &&
    paywall.freeUnlockAt != null &&
    paywall.freeUnlockAt.getTime() <= now.getTime()
  );
}

export function computeFreeUnlockAt(params: {
  publishedAt: Date;
  freeUnlockEnabled: boolean;
  freeUnlockDelaySec: number | null;
}): Date | null {
  if (!params.freeUnlockEnabled || params.freeUnlockDelaySec == null) {
    return null;
  }

  return new Date(params.publishedAt.getTime() + params.freeUnlockDelaySec * 1000);
}

export function isPaywallContentAccessible(params: {
  postAuthorId?: string | null;
  paywall: PaywallFreeUnlockFields & { accesses?: PaywallAccessRow[] };
  userId?: string;
  now?: Date;
}): boolean {
  const { postAuthorId, paywall, userId, now = new Date() } = params;

  if (isScheduleUnlocked(paywall, now)) {
    return true;
  }

  if (!userId) {
    return false;
  }

  if (postAuthorId && postAuthorId === userId) {
    return true;
  }

  return (paywall.accesses ?? []).some((access) => {
    if (access.userId !== userId) return false;
    if (!access.isActive) return false;
    if (access.revokedAt) return false;
    if (access.expiresAt && access.expiresAt <= now) return false;
    return true;
  });
}

type PostWithPremiumDocument = Pick<
  PostLocalizationInput,
  'i18n' | 'title' | 'previewText' | 'lang' | 'lastEditedAt' | 'lastLocalizedAt'
> & {
  accessMode?: string | null;
  authorId?: string | null;
  document?: unknown | null;
  paywalls?: Array<
    PaywallFreeUnlockFields & {
      scope?: string;
      accesses?: PaywallAccessRow[];
    }
  >;
};

/** `paywalls` must already be accessibility-filtered (purchase, author, or schedule unlock). */
export function maskPremiumPostDocumentIfLocked<T extends PostWithPremiumDocument>(
  post: T,
): T {
  if (post.accessMode !== 'PREMIUM') {
    return post;
  }

  const hasAccessiblePostPaywall = post.paywalls?.some(
    (paywall) => paywall.scope === 'POST',
  );
  if (hasAccessiblePostPaywall) {
    return post;
  }

  // The main document is private in its entirety, including its derived preview and cover.
  return {
    ...post,
    document: null,
    paywalls: [],
    previewText: null,
    i18n: projectPostPreviewI18n(post, { includePreviewText: false }) ?? null,
    thumbnailFileId: null,
    thumbnailFile: null,
    ...('contentText' in post && { contentText: null }),
  };
}

export function isPremiumPostDocumentVisible(
  post: PostWithPremiumDocument,
  userId?: string,
  now?: Date,
): boolean {
  if (post.accessMode !== 'PREMIUM') {
    return true;
  }

  const postPaywall = post.paywalls?.find((paywall) => paywall.scope === 'POST');
  if (!postPaywall) {
    return false;
  }

  return isPaywallContentAccessible({
    postAuthorId: post.authorId,
    paywall: postPaywall,
    userId,
    now,
  });
}
