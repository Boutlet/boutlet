import {
  ChannelKind,
  ChannelMemberRole,
  ChannelMemberStatus,
  ChannelPostingPolicy,
  ChannelStatus,
} from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import {
  ForbiddenException,
  InvalidException,
  NotFoundException,
} from '~/.server/lib/exceptions';
import { POSTING_ROLES_BY_POLICY } from '~/lib/channels/channel-posting-policy';

const MANAGE_ROLES: ChannelMemberRole[] = [
  ChannelMemberRole.OWNER,
  ChannelMemberRole.ADMIN,
];

export async function assertCanManageChannel(channelId: string, actorUserId: string) {
  const channel = await prisma.channel.findUnique({
    where: { id: channelId },
    select: {
      id: true,
      primaryOwnerId: true,
      deletedAt: true,
    },
  });

  if (!channel || channel.deletedAt) {
    throw new NotFoundException('Channel not found', 'channelId');
  }

  if (channel.primaryOwnerId === actorUserId) {
    return channel;
  }

  const membership = await prisma.channelMember.findUnique({
    where: {
      channelId_userId: {
        channelId,
        userId: actorUserId,
      },
    },
    select: {
      role: true,
      status: true,
    },
  });

  if (
    membership &&
    membership.status === ChannelMemberStatus.ACTIVE &&
    MANAGE_ROLES.includes(membership.role)
  ) {
    return channel;
  }

  throw new ForbiddenException('You do not have permission to manage this channel');
}

export async function assertCanDeleteChannel(channelId: string, actorUserId: string) {
  const channel = await prisma.channel.findUnique({
    where: { id: channelId },
    select: {
      id: true,
      primaryOwnerId: true,
      deletedAt: true,
      status: true,
      kind: true,
      memberCount: true,
    },
  });

  if (!channel || channel.deletedAt || channel.status === ChannelStatus.DELETED) {
    throw new NotFoundException('Channel not found', 'channelId');
  }

  if (channel.primaryOwnerId !== actorUserId) {
    throw new ForbiddenException('You do not have permission to delete this channel');
  }

  if (channel.kind === ChannelKind.SYSTEM) {
    throw new ForbiddenException('System channels cannot be deleted');
  }

  return channel;
}

const ELEVATED_MEMBER_ROLES: ChannelMemberRole[] = [
  ChannelMemberRole.OWNER,
  ChannelMemberRole.ADMIN,
];

export function assertCanModerateMemberTarget(args: {
  actorRole: ChannelMemberRole;
  targetRole: ChannelMemberRole;
  actorUserId: string;
  targetUserId: string;
  primaryOwnerUserId: string;
}): void {
  const { actorRole, targetRole, actorUserId, targetUserId, primaryOwnerUserId } = args;

  if (actorUserId === targetUserId) {
    throw new ForbiddenException('You cannot moderate yourself');
  }

  if (targetUserId === primaryOwnerUserId) {
    throw new ForbiddenException('Cannot moderate the channel owner');
  }

  if (
    ELEVATED_MEMBER_ROLES.includes(targetRole) &&
    actorRole !== ChannelMemberRole.OWNER
  ) {
    throw new ForbiddenException('Only the channel owner can moderate admins');
  }
}

const ASSIGNABLE_ROLES_BY_ACTOR: Partial<Record<ChannelMemberRole, ChannelMemberRole[]>> =
  {
    [ChannelMemberRole.OWNER]: [
      ChannelMemberRole.ADMIN,
      ChannelMemberRole.MODERATOR,
      ChannelMemberRole.CREATOR,
      ChannelMemberRole.MEMBER,
    ],
    [ChannelMemberRole.ADMIN]: [
      ChannelMemberRole.MODERATOR,
      ChannelMemberRole.CREATOR,
      ChannelMemberRole.MEMBER,
    ],
  };

export async function resolveActorChannelRole(
  channelId: string,
  actorUserId: string,
  primaryOwnerUserId: string,
): Promise<ChannelMemberRole> {
  if (primaryOwnerUserId === actorUserId) {
    return ChannelMemberRole.OWNER;
  }

  const membership = await prisma.channelMember.findUnique({
    where: {
      channelId_userId: {
        channelId,
        userId: actorUserId,
      },
    },
    select: {
      role: true,
    },
  });

  if (!membership) {
    throw new ForbiddenException('You do not have permission to manage this channel');
  }

  return membership.role;
}

export function assertCanAssignMemberRole(
  actorRole: ChannelMemberRole,
  newRole: ChannelMemberRole,
): void {
  if (newRole === ChannelMemberRole.OWNER) {
    throw new InvalidException('Owner role cannot be assigned through this API', 'role');
  }

  const allowedRoles = ASSIGNABLE_ROLES_BY_ACTOR[actorRole];
  if (!allowedRoles?.includes(newRole)) {
    throw new ForbiddenException('You do not have permission to assign this role');
  }
}

type ChannelMembership = {
  role: ChannelMemberRole;
  status: ChannelMemberStatus;
};

function assertActorMeetsChannelPostingPolicy(
  policy: ChannelPostingPolicy,
  membership: ChannelMembership | null,
  forbiddenMessage: string,
) {
  if (policy === ChannelPostingPolicy.EVERYONE) {
    return;
  }

  if (!membership || membership.status !== ChannelMemberStatus.ACTIVE) {
    throw new ForbiddenException(forbiddenMessage);
  }

  if (policy === ChannelPostingPolicy.MEMBERS_ONLY) {
    return;
  }

  const allowedRoles = POSTING_ROLES_BY_POLICY[policy];
  if (allowedRoles.includes(membership.role)) {
    return;
  }

  throw new ForbiddenException(forbiddenMessage);
}

async function loadChannelMembership(channelId: string, actorUserId: string) {
  return prisma.channelMember.findUnique({
    where: {
      channelId_userId: {
        channelId,
        userId: actorUserId,
      },
    },
    select: {
      role: true,
      status: true,
    },
  });
}

async function assertChannelPostingPolicy(
  channel: { id: string },
  actorUserId: string,
  policy: ChannelPostingPolicy,
  forbiddenMessage: string,
) {
  if (policy === ChannelPostingPolicy.EVERYONE) {
    return channel;
  }

  const membership = await loadChannelMembership(channel.id, actorUserId);
  assertActorMeetsChannelPostingPolicy(policy, membership, forbiddenMessage);

  return channel;
}

export async function assertCanPostToChannel(channelId: string, actorUserId: string) {
  const channel = await prisma.channel.findUnique({
    where: { id: channelId },
    select: {
      id: true,
      postingPolicy: true,
      deletedAt: true,
    },
  });

  if (!channel || channel.deletedAt) {
    throw new NotFoundException('Channel not found', 'channelId');
  }

  return assertChannelPostingPolicy(
    channel,
    actorUserId,
    channel.postingPolicy,
    'You do not have permission to post in this channel',
  );
}

export async function assertCanCommentOnChannel(channelId: string, actorUserId: string) {
  const channel = await prisma.channel.findUnique({
    where: { id: channelId },
    select: {
      id: true,
      commentPolicy: true,
      deletedAt: true,
    },
  });

  if (!channel || channel.deletedAt) {
    throw new NotFoundException('Channel not found', 'channelId');
  }

  return assertChannelPostingPolicy(
    channel,
    actorUserId,
    channel.commentPolicy,
    'You do not have permission to comment in this channel',
  );
}
