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
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { debounce } from '~/lib/utils';
import type { action } from '~/routes/apis/socials/comment';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  socialId?: string;
  onRemove?: () => void;
}

export default function SocialDraftRemoveAlert({
  open,
  onOpenChange,
  socialId,
  onRemove,
}: Props) {
  const { t, user } = useRootLoaderData();
  const toast = useToast();
  const { fetcher, isLoading } = useEasyFetcher<typeof action>((data) => {
    if (data.message) {
      console.error(data.message);
      toast.add({
        title: data.message,
        type: 'error',
      });
      return;
    }
    onRemove?.();
    onOpenChange(false);
    toast.add({
      title: t.sideBar.feed.post.draftRemoved,
      type: 'success',
    });
  });
  const removeDraft = debounce(() => {
    if (isLoading) return;
    fetcher.submit(null, {
      method: 'DELETE',
      action: `/api/socials/drafts/${socialId}`,
    });
  }, 300);
  const handleRemoveDraft = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || !socialId) return;
    removeDraft();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.dialogTitles.delete}</AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">
              {t.sideBar.feed.post.removeDraft}
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose
            render={(props) => (
              <Button size="md" variant="outline" disabled={isLoading} {...props}>
                {t.words.cancel}
              </Button>
            )}
          />
          <Button
            size="md"
            variant="destructive"
            onClick={handleRemoveDraft}
            disabled={isLoading}
          >
            {isLoading && <Loader className="animate-spin" />}
            {t.words.delete}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
