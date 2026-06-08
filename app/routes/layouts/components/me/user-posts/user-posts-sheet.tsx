import { Sheet } from '~/components/ui/sheet';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import UserPostsSheetContent from './components/user-posts-sheet-content';

interface Props {
  className?: string;
}

export default function UserPostsSheet({ className }: Props) {
  const { userPostsOpen, userPostsHandle, setUserPostsOpen } = useSideBarStore();

  return (
    <Sheet open={userPostsOpen} onOpenChange={setUserPostsOpen}>
      {userPostsHandle && (
        <UserPostsSheetContent
          key={userPostsHandle}
          open={userPostsOpen}
          onOpenChange={setUserPostsOpen}
          handle={userPostsHandle}
          className={className}
        />
      )}
    </Sheet>
  );
}
