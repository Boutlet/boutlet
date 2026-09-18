import { useQueryClient } from '@tanstack/react-query';
import { CheckIcon, ChevronDownIcon, LogOutIcon, PlusIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { ChannelData } from '~/common/types/data.types';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogIcon,
  AlertDialogTitle,
} from '~/components/ui/primitives/alert-dialog';
import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import { toast } from '~/components/ui/primitives/toast';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import {
  channelMemberJoin,
  channelMemberLeave,
} from '~/lib/api/channels/channel-members.api';
import { getListSession } from '~/lib/lists/list-session';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

type ChannelFollowButtonProps = {
  channel: ChannelData;
  onMembershipChange: () => void;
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
  onMembershipChange,
  viewerId,
}: ChannelFollowButtonProps & { viewerId: string | null }) {
  const client = useQueryClient();
  const request = useRef<AbortController | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const handoffFocus = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [joinedStatus, setJoinedStatus] = useState<string | null>(null);
  const membership = viewerId ? channel.members?.[0] : undefined;
  const status = joinedStatus ?? membership?.status;
  const owner = membership?.role === 'OWNER';
  const following = status === 'ACTIVE' || owner;
  const pending = status === 'PENDING';
  const invited = status === 'INVITED';
  const banned = status === 'BANNED';
  const closed =
    channel.status !== 'ACTIVE' ||
    !['OPEN', 'APPROVAL_REQUIRED'].includes(channel.joinPolicy);
  const disabled = following || pending || invited || banned || closed;
  const label = following
    ? '가입됨'
    : pending
      ? '가입 승인 대기'
      : invited
        ? '초대 수락 필요'
        : banned
          ? '가입 불가'
          : closed
            ? '가입 마감'
            : '가입하기';

  useEffect(() => () => request.current?.abort(), []);

  async function updateMembership(action: 'join' | 'leave') {
    const leaving = action === 'leave';
    if (request.current || (leaving ? !leaveOpen || !following || owner : disabled))
      return;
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
    setLeaveError(null);
    try {
      const response = await (leaving ? channelMemberLeave : channelMemberJoin)(
        channel.id,
        controller.signal,
      );
      if (!current()) return;
      if (response.ok === false) {
        if (response.status === 401) {
          setLeaveOpen(false);
          openLoginDialog();
          return;
        }
        if (
          leaving &&
          response.data?.error?.message === 'Transfer channel ownership before leaving'
        ) {
          throw new Error('채널 소유권을 다른 멤버에게 넘긴 후 탈퇴할 수 있어요.');
        }
        throw new Error(
          leaving
            ? '채널을 탈퇴하지 못했어요. 잠시 후 다시 시도해주세요.'
            : '채널에 가입하지 못했어요. 잠시 후 다시 시도해주세요.',
        );
      }
      const member = response.data;
      if (
        member?.channelId !== channel.id ||
        member.userId !== viewerId ||
        !(leaving ? ['LEFT'] : ['ACTIVE', 'PENDING']).includes(member.status)
      ) {
        throw new Error('채널 가입 상태를 확인하지 못했어요. 다시 시도해주세요.');
      }
      setJoinedStatus(member.status);
      if (leaving) setLeaveOpen(false);
      toast.add({
        title: leaving
          ? '채널에서 탈퇴했어요.'
          : member.status === 'PENDING'
            ? '채널 가입을 요청했어요. 승인 후 참여할 수 있어요.'
            : '채널에 가입했어요.',
        tone: 'success',
      });
      onMembershipChange();
    } catch (error) {
      if (current() && leaving) {
        setLeaveError(
          error instanceof Error
            ? error.message
            : '채널을 탈퇴하지 못했어요. 잠시 후 다시 시도해주세요.',
        );
      } else if (current()) {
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

  const changeLeaveOpen = (nextOpen: boolean) => {
    if (request.current) return;
    setLeaveError(null);
    setLeaveOpen(nextOpen);
  };

  return (
    <>
      {following ? (
        <Menu
          open={menuOpen}
          onOpenChange={(nextOpen) => {
            if (nextOpen) handoffFocus.current = false;
            setMenuOpen(nextOpen);
          }}
        >
          <MenuTrigger
            ref={trigger}
            appearance="unstyled"
            disabled={busy}
            render={
              <Button
                appearance="outline"
                tone="neutral"
                loading={busy}
                className="shrink-0"
              />
            }
          >
            <CheckIcon aria-hidden="true" className="size-4" strokeWidth={1.75} />
            가입됨
            <ChevronDownIcon aria-hidden="true" className="size-4" strokeWidth={1.75} />
          </MenuTrigger>
          <MenuPortal>
            <MenuPositioner side="bottom" align="end" sideOffset={4}>
              <MenuPopup
                finalFocus={() => (handoffFocus.current ? false : trigger.current)}
              >
                <MenuItem
                  tone="danger"
                  onClick={() => {
                    handoffFocus.current = true;
                    setMenuOpen(false);
                    changeLeaveOpen(true);
                  }}
                >
                  <LogOutIcon aria-hidden="true" strokeWidth={1.75} />
                  채널 탈퇴
                </MenuItem>
              </MenuPopup>
            </MenuPositioner>
          </MenuPortal>
        </Menu>
      ) : (
        <Button
          ref={trigger}
          appearance="outline"
          tone="neutral"
          disabled={disabled}
          loading={busy}
          onClick={() => void updateMembership('join')}
          className="shrink-0"
        >
          {!disabled && (
            <PlusIcon aria-hidden="true" className="size-4" strokeWidth={1.75} />
          )}
          {label}
        </Button>
      )}
      <AlertDialog open={leaveOpen} onOpenChange={changeLeaveOpen}>
        <AlertDialogContent
          size="sm"
          tone="danger"
          initialFocus={cancel}
          finalFocus={() => trigger.current}
        >
          <AlertDialogHeader>
            <AlertDialogIcon>
              <LogOutIcon aria-hidden="true" strokeWidth={1.75} />
            </AlertDialogIcon>
            <AlertDialogHeading>
              <AlertDialogTitle>
                {owner ? '채널 소유권을 먼저 넘겨주세요.' : '채널에서 탈퇴할까요?'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {owner
                  ? '채널 소유권을 다른 멤버에게 넘긴 후 탈퇴할 수 있어요.'
                  : `${channel.name} 채널의 멤버 자격을 종료해요.`}
              </AlertDialogDescription>
            </AlertDialogHeading>
          </AlertDialogHeader>
          {leaveError && (
            <p role="alert" className="mt-4 text-sm text-danger-text">
              {leaveError}
            </p>
          )}
          <AlertDialogFooter>
            <Button
              ref={cancel}
              appearance="outline"
              tone="neutral"
              disabled={busy}
              onClick={() => changeLeaveOpen(false)}
            >
              취소
            </Button>
            <Button
              tone="danger"
              loading={busy}
              disabled={busy || owner}
              onClick={() => void updateMembership('leave')}
            >
              탈퇴
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
