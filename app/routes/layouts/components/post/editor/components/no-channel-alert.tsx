import { Loader } from 'lucide-react';

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isFetching: boolean;
  onPublish?: () => void;
}

export default function NoChannelAlert({
  open,
  onOpenChange,
  isFetching,
  onPublish,
}: Props) {
  const { t } = useRootLoaderData();

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.sideBar.feed.post.noChannelSelected}</AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">
              {t.sideBar.feed.post.noChannelSelectedDescription}
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose
            render={(props) => (
              <Button size="md" variant="outline" {...props}>
                {t.words.cancel}
              </Button>
            )}
          />
          <Button size="md" variant="primary" onClick={onPublish}>
            {isFetching && <Loader className="animate-spin" />}
            {t.sideBar.feed.post.publishWithoutChannel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
