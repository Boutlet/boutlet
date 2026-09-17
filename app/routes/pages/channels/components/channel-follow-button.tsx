import { useQueryClient } from '@tanstack/react-query';
import { CheckIcon, PlusIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { ChannelData } from '~/common/types/data.types';
import { Button } from '~/components/ui/primitives/button';
import { toast } from '~/components/ui/primitives/toast';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { channelMemberJoin } from '~/lib/api/channels/channel-members.api';
import { getListSession } from '~/lib/lists/list-session';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

type ChannelFollowButtonProps = {
  channel: ChannelData;
  onJoined: () => void;
};

export function ChannelFollowButton(props: ChannelFollowButtonProps) {
  const viewerId = useRootLoaderData()?.user?.id ?? null;
  return (
    <ChannelFollowAction
      {...props}
      key={`${viewerId}:${props.channel.id}:${props.channel.members?.[0]?.status ?? ''}`}
      viewerId={viewerId}
    />
  );
}

function ChannelFollowAction({
  channel,
  onJoined,
  viewerId,
}: ChannelFollowButtonProps & { viewerId: string | null }) {
  const client = useQueryClient();
  const request = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [joinedStatus, setJoinedStatus] = useState<string | null>(null);
  const membership = viewerId ? channel.members?.[0] : undefined;
  const status = joinedStatus ?? membership?.status;
  const following = status === 'ACTIVE' || membership?.role === 'OWNER';
  const pending = status === 'PENDING';
  const invited = status === 'INVITED';
  const banned = status === 'BANNED';
  const closed =
    channel.status !== 'ACTIVE' ||
    !['OPEN', 'APPROVAL_REQUIRED'].includes(channel.joinPolicy);
  const disabled = following || pending || invited || banned || closed;
  const label = following
    ? '팔로잉'
    : pending
      ? '가입 승인 대기'
      : invited
        ? '초대 수락 필요'
        : banned
          ? '가입 불가'
          : closed
            ? '가입 마감'
            : '팔로우';

  useEffect(() => () => request.current?.abort(), []);

  async function join() {
    if (request.current || disabled) return;
    if (!viewerId) {
      openLoginDialog();
      return;
    }
    const controller = new AbortController();
    const generation = getListSession(client).generation;
    const current = () => {
      const session = getListSession(client);
      return (
        !controller.signal.aborted &&
        session.generation === generation &&
        session.session?.viewerId === viewerId
      );
    };
    if (!current()) return;
    request.current = controller;
    setBusy(true);
    try {
      const response = await channelMemberJoin(channel.id, controller.signal);
      if (!current()) return;
      if (!response.ok) {
        if (response.status === 401) {
          openLoginDialog();
          return;
        }
        throw new Error('Channel join failed');
      }
      const member = response.data;
      if (
        member?.channelId !== channel.id ||
        member.userId !== viewerId ||
        !['ACTIVE', 'PENDING'].includes(member.status)
      ) {
        throw new Error('Invalid channel membership');
      }
      setJoinedStatus(member.status);
      toast.add({
        title:
          member.status === 'PENDING'
            ? '채널 가입을 요청했어요. 승인 후 참여할 수 있어요.'
            : '채널을 팔로우했어요.',
        tone: 'success',
      });
      onJoined();
    } catch {
      if (current()) {
        toast.add({
          title: '채널에 가입하지 못했어요. 잠시 후 다시 시도해주세요.',
          tone: 'danger',
        });
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (request.current === controller) request.current = null;
    }
  }

  return (
    <Button
      appearance="outline"
      tone="neutral"
      disabled={disabled}
      loading={busy}
      onClick={() => void join()}
      className="shrink-0"
    >
      {following ? (
        <CheckIcon aria-hidden="true" className="size-4" strokeWidth={1.75} />
      ) : !disabled ? (
        <PlusIcon aria-hidden="true" className="size-4" strokeWidth={1.75} />
      ) : null}
      {label}
    </Button>
  );
}
