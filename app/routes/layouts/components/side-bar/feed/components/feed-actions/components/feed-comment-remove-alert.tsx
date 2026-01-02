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
import type { ClientComment } from '~/hooks/use-feed/types/feed';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { debounce } from '~/lib/utils';
import type { action } from '~/routes/apis/socials/comments';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  socialId: string;
  comment: ClientComment;
}

export default function FeedCommentRemoveAlert({
  open,
  onOpenChange,
  socialId,
  comment,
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
    onOpenChange(false);
    toast.add({
      title: t.sideBar.feed.comments.deleted,
      type: 'success',
    });
  });
  const removeComment = debounce(() => {
    if (isLoading) return;
    fetcher.submit(
      { commentId: comment.id },
      {
        method: 'delete',
        action: `/api/socials/${socialId}/comments`,
      },
    );
  }, 300);
  const handleRemoveComment = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || !socialId || user.id !== comment?.author?.id) return;
    removeComment();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.dialogTitles.delete}</AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">
              {`"${comment.content.slice(0, 10)}${comment.content.length > 10 ? '...' : ''}"${t.sideBar.feed.comments.willBeDeleted}`}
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
            onClick={handleRemoveComment}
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
