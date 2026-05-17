import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import { cn } from '~/lib/utils';
import { useChannelStore } from '~/stores/use-channel-store';

import LoginForm from '../header/components/user-form/login-form';
import UserFormDialog from '../header/components/user-form/user-form-dialog';
import ChannelCreate from './channel-create/channel-create';
import ChannelSearch from './channel-search/channel-search';

interface Props {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export default function ChannelDialog({ open, onOpenChange, className }: Props) {
  const { dialogPage, loginOpen, setLoginOpen } = useChannelStore();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onClick={(e) => {
          e.stopPropagation();
        }}
        className={cn('w-full max-w-199.5!', className)}
      >
        <SmoothFadeIn
          replayKey={dialogPage}
          offsetX={48}
          offsetY={0}
          opacityDuration={0.15}
          filterDuration={0.22}
          moveDuration={0.35}
          skipInitialAnimation
          className="w-full px-8 py-6"
        >
          {dialogPage === 'search' && <ChannelSearch />}
          {dialogPage === 'create' && <ChannelCreate />}
        </SmoothFadeIn>
      </DialogContent>

      {/* 채널 다이얼로그 전용 로그인 다이얼로그 */}
      <UserFormDialog open={loginOpen} onOpenChange={setLoginOpen}>
        <LoginForm />
      </UserFormDialog>
    </Dialog>
  );
}
