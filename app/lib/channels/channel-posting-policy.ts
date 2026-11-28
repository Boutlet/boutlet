import type { ChannelMemberRole, ChannelPostingPolicy } from '@prisma/client';

export const POSTING_ROLES_BY_POLICY: Record<string, string[]> = {
  OWNER_ONLY: ['OWNER'],
  ADMINS_ONLY: ['OWNER', 'ADMIN'],
  MODERATORS_ONLY: ['OWNER', 'ADMIN', 'MODERATOR'],
  CREATORS_ONLY: ['OWNER', 'ADMIN', 'CREATOR'],
};

type ChannelMemberLike =
  | {
      role: ChannelMemberRole | string;
      status: string;
    }
  | null
  | undefined;

export function isChannelWritable(
  postingPolicy: ChannelPostingPolicy | string | undefined,
  member: ChannelMemberLike,
): boolean {
  if (member?.status !== 'ACTIVE') return false;

  if (postingPolicy === 'MEMBERS_ONLY' || postingPolicy === 'EVERYONE') {
    return true;
  }

  const allowedRoles =
    POSTING_ROLES_BY_POLICY[
      postingPolicy as Exclude<ChannelPostingPolicy, 'MEMBERS_ONLY' | 'EVERYONE'>
    ];

  if (!allowedRoles) return false;

  return allowedRoles.includes(member.role as ChannelMemberRole);
}
