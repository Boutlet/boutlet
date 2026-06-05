import { ChannelMemberStatus } from '@prisma/client';
import { useState } from 'react';
import { BsBan } from 'react-icons/bs';
import { CiLogout } from 'react-icons/ci';
import { IoIosMore } from 'react-icons/io';
import { IoShieldOutline } from 'react-icons/io5';

import type { ChannelMemberDetails } from '~/common/types/data.types';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import useChannelMembersLoaderData from '../../hooks/use-channel-members-loader-data';
import ChannelMemberBanAlert from './channel-member-ban-alert';
import ChannelMemberRemoveAlert from './channel-member-remove-alert';
import ChannelMemberRoleDialog from './channel-member-role-dialog';
import ChannelMemberUnbanAlert from './channel-member-unban-alert';

interface Props {
  member: ChannelMemberDetails;
  variant?: 'ghost' | 'outline';
  className?: string;
  iconClassName?: string;
  onMemberRemove: (member: ChannelMemberDetails) => void;
  onMemberBan: (member: ChannelMemberDetails) => void;
  onMemberUnban: (member: ChannelMemberDetails) => void;
  onMemberChangeRole: (member: ChannelMemberDetails) => void;
}

export default function ChannelMemberMore({
  member,
  variant = 'ghost',
  className,
  iconClassName,
  onMemberRemove,
  onMemberBan,
  onMemberUnban,
  onMemberChangeRole,
}: Props) {
  const { user } = useRootLoaderData();
  const { t } = useChannelMembersLoaderData();

  // * 권한 변경 다이얼로그
  const [openRole, setOpenRole] = useState(false);
  const handleOpenRoleAlert = () => {
    if (!user) return;
    setOpenRole(true);
  };

  // * 탈퇴 알림
  const [openLeave, setOpenLeave] = useState(false);
  const handleOpenLeaveAlert = () => {
    if (!user) return;
    setOpenLeave(true);
  };

  // * 차단 알림
  const [openBan, setOpenBan] = useState(false);
  const handleOpenBanAlert = () => {
    if (!user) return;
    setOpenBan(true);
  };

  // * 차단 해제 알림
  const [openUnban, setOpenUnban] = useState(false);
  const handleOpenUnbanAlert = () => {
    if (!user) return;
    setOpenUnban(true);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={(props) => (
            <Button
              {...props}
              size="icon"
              variant={variant}
              className={className}
              onClick={(e) => e.stopPropagation()}
            >
              <IoIosMore className={cn('size-4', iconClassName)} />
            </Button>
          )}
        />
        <DropdownMenuContent side="bottom" className="min-w-40">
          {member.status !== ChannelMemberStatus.BANNED && (
            <DropdownMenuItem
              className="gap-2.5"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenRoleAlert();
              }}
            >
              <IoShieldOutline />
              {t.memberMore.changeRole.menu}
            </DropdownMenuItem>
          )}
          {member.status !== ChannelMemberStatus.BANNED && (
            <DropdownMenuSeparator className="my-2" />
          )}
          {member.status !== ChannelMemberStatus.BANNED && (
            <DropdownMenuItem
              className="gap-2.5 text-destructive hover:text-destructive!"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenLeaveAlert();
              }}
            >
              <CiLogout className="text-destructive" />
              {t.memberMore.removeMember.menu}
            </DropdownMenuItem>
          )}
          {member.status !== ChannelMemberStatus.BANNED && (
            <DropdownMenuItem
              className="gap-2.5 text-destructive hover:text-destructive!"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenBanAlert();
              }}
            >
              <BsBan className="text-destructive" />
              {t.memberMore.banMember.menu}
            </DropdownMenuItem>
          )}
          {member.status === ChannelMemberStatus.BANNED && (
            <DropdownMenuItem
              className="gap-2.5"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenUnbanAlert();
              }}
            >
              <IoShieldOutline />
              {t.memberMore.unbanMember.menu}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ChannelMemberRoleDialog
        open={openRole}
        onOpenChange={setOpenRole}
        member={member}
        onMemberChangeRole={onMemberChangeRole}
      />
      <ChannelMemberRemoveAlert
        open={openLeave}
        onOpenChange={setOpenLeave}
        member={member}
        onMemberRemove={onMemberRemove}
      />
      <ChannelMemberBanAlert
        open={openBan}
        onOpenChange={setOpenBan}
        member={member}
        onMemberBan={onMemberBan}
      />
      <ChannelMemberUnbanAlert
        open={openUnban}
        onOpenChange={setOpenUnban}
        member={member}
        onMemberUnban={onMemberUnban}
      />
    </>
  );
}
