import { Dialog, DialogContent } from '~/components/ui/dialog';
import { cn } from '~/lib/utils';

import LoginForm from '../header/components/user-form/login-form';
import UserFormDialog from '../header/components/user-form/user-form-dialog';
import ChannelCreateDialog from './channel-create-dialog/channel-create-dialog';
import ChannelSearch from './channel-search/channel-search';
import { useChannelSearchStore } from './stores/use-channel-search-store';

export type ChannelDialogType = 'side-menu' | 'side-bar';

interface Props {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  type?: ChannelDialogType;
  className?: string;
}

export default function ChannelDialog({
  open,
  onOpenChange,
  type = 'side-bar',
  className,
}: Props) {
  const { loginOpen, setLoginOpen } = useChannelSearchStore();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onClick={(e) => {
          e.stopPropagation();
        }}
        className={cn(
          'max-h-[calc(100dvh-2rem)] min-h-[calc(100dvh-2rem)] max-w-[820px]! min-w-full overflow-hidden px-0 pt-6! pb-4! t:max-h-[calc(100vh-3rem)]! t:min-h-200! t:min-w-200 t:pt-8! t:pb-4!',
          className,
        )}
      >
        <ChannelSearch type={type} />
      </DialogContent>

      {/* 채널 다이얼로그 전용 로그인 다이얼로그 */}
      <UserFormDialog open={loginOpen} onOpenChange={setLoginOpen}>
        <LoginForm />
      </UserFormDialog>

      <ChannelCreateDialog className={className} />
    </Dialog>
  );
}
