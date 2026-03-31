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
import { debounce } from '~/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRemove?: () => void;
}

export default function PaywallDeleteThumbnailAlert({
  open,
  onOpenChange,
  onRemove,
}: Props) {
  const { t, user } = useRootLoaderData();
  const removeDraft = debounce(async () => {
    onRemove?.();
  }, 300);
  const handleRemoveDraft = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    removeDraft();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.dialogTitles.delete}</AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">
              {t.sideBar.feed.post.removeThumbnail}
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
          <Button size="md" variant="destructive" onClick={handleRemoveDraft}>
            {t.words.delete}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
