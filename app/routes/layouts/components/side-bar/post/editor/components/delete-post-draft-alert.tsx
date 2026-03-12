import { Loader } from 'lucide-react';
import { useState } from 'react';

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
import { useToast } from '~/hooks/use-toast';
import { debounce } from '~/lib/utils';

import { deletePost } from '../utils/post-editor-api';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  postId?: string;
  onRemove?: () => void;
}

export default function DeletePostDraftAlert({
  open,
  onOpenChange,
  postId,
  onRemove,
}: Props) {
  const { t, user } = useRootLoaderData();
  const toast = useToast();
  // const { fetcher, isLoading } = useEasyFetcher<typeof action>((data) => {
  //   if (data.message) {
  //     console.error(data.message);
  //     toast.add({
  //       title: data.message,
  //       type: 'error',
  //     });
  //     return;
  //   }
  //   onRemove?.();
  //   onOpenChange(false);
  //   toast.add({
  //     title: t.sideBar.feed.post.draftRemoved,
  //     type: 'success',
  //   });
  // });
  const [isFetching, setIsFetching] = useState(false);
  const removeDraft = debounce(async () => {
    if (!postId || isFetching) return;
    setIsFetching(true);
    const response = await deletePost(postId!);
    if (response.ok === false) {
      const errorMessage = response.data.error.message || 'Failed to delete post draft';
      console.error(errorMessage);
      toast.add({
        title: errorMessage,
        type: 'error',
      });
      setIsFetching(false);
      return;
    }
    onRemove?.();
    onOpenChange(false);
    toast.add({
      title: t.sideBar.feed.post.draftRemoved,
      type: 'success',
    });
    setIsFetching(false);
  }, 300);
  const handleRemoveDraft = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || !postId) return;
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
              <Button size="md" variant="outline" disabled={isFetching} {...props}>
                {t.words.cancel}
              </Button>
            )}
          />
          <Button
            size="md"
            variant="destructive"
            onClick={handleRemoveDraft}
            disabled={isFetching}
          >
            {isFetching && <Loader className="animate-spin" />}
            {t.words.delete}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
