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
import { getLocalizedChannelName } from '~/lib/channels/channel-presentation';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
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
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const channelName = getLocalizedChannelName(channel, language);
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
    ? ui('channels.joined_47241')
    : pending
      ? ui('channels.awaitingApproval_1bdd1')
      : invited
        ? ui('channels.acceptYourInvitation_dc39e')
        : banned
          ? ui('channels.canTJoin_8c1fc')
          : closed
            ? ui('channels.joiningClosed_bada3')
            : ui('channels.joinChannel_1314d');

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
          throw new Error(
            ui('channels.transferOwnershipToAnotherMemberBeforeLeavingThisChannel_e3624'),
          );
        }
        throw new Error(
          leaving
            ? ui('channels.weCouldnTLeaveTheChannelPleaseTryAgainShortly_497ee')
            : ui('channels.weCouldnTJoinTheChannelPleaseTryAgainShortly_c8f5f'),
        );
      }
      const member = response.data;
      if (
        member?.channelId !== channel.id ||
        member.userId !== viewerId ||
        !(leaving ? ['LEFT'] : ['ACTIVE', 'PENDING']).includes(member.status)
      ) {
        throw new Error(ui('channels.weCouldnTCheckYourMembershipPleaseTryAgain_900fb'));
      }
      setJoinedStatus(member.status);
      if (leaving) setLeaveOpen(false);
      toast.add({
        title: leaving
          ? ui('channels.youLeftTheChannel_5a2bb')
          : member.status === 'PENDING'
            ? ui('channels.yourRequestIsInYouCanJoinOnceItS_ee7c6')
            : ui('channels.youJoinedTheChannel_da5ea'),
        tone: 'success',
      });
      onMembershipChange();
    } catch (error) {
      if (current() && leaving) {
        setLeaveError(
          error instanceof Error
            ? error.message
            : ui('channels.weCouldnTLeaveTheChannelPleaseTryAgainShortly_497ee'),
        );
      } else if (current()) {
        toast.add({
          title: ui('channels.weCouldnTJoinTheChannelPleaseTryAgainShortly_c8f5f'),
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
            {ui('channels.joined_47241')}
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
                  {ui('channels.leaveChannel_111c8')}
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
                {owner
                  ? ui('channels.pleaseTransferChannelOwnershipFirst_33fd9')
                  : ui('channels.leaveThisChannel_f3b00')}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {owner
                  ? ui(
                      'channels.transferOwnershipToAnotherMemberBeforeLeavingThisChannel_e3624',
                    )
                  : ui('channels.youLlNoLongerBeAMemberOfValue_961c2', {
                      p0: channelName,
                    })}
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
              {ui('channels.cancel_19b2d')}
            </Button>
            <Button
              tone="danger"
              loading={busy}
              disabled={busy || owner}
              onClick={() => void updateMembership('leave')}
            >
              {ui('channels.leave_80fa1')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
