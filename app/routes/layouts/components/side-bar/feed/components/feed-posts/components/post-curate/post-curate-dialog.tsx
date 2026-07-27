import type { SafePost } from '~/common/types/data.types';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useSideBarStore } from '~/stores/use-side-bar-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  post?: SafePost;
}

export default function PostCurateDialog({ open, onOpenChange, post: _post }: Props) {
  const { user: _user } = useRootLoaderData();
  const { setLoginOpen: _setLoginOpen } = useSideBarStore();
  const { setLoginOpen: _setLoginOpenMenu } = useSideMenuStore();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onClick={(e) => {
          e.stopPropagation();
        }}
        className="max-w-140! gap-0 bg-background px-1"
      >
        큐레이트
      </DialogContent>
    </Dialog>
  );
}
