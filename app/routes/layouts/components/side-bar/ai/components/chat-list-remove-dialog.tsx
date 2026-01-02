import { useEffect, useState } from 'react';

import LoadingCheck from '~/components/motion/icons/loading-check';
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
import type { ClientAiChat } from '~/hooks/use-ai/types/ai';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { action } from '~/routes/ai/ai-chat';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chat?: ClientAiChat;
}

export default function ChatListRemoveDialog({ open, onOpenChange, chat }: Props) {
  const { t } = useRootLoaderData();
  const [removed, setRemoved] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const { fetcher, isLoading } = useEasyFetcher<typeof action>((data) => {
    if (data.message) {
      setDisabled(false);
      return console.error(data.message);
    }
    setRemoved(true);
    setTimeout(() => {
      onOpenChange(false);
    }, 150);
  });

  const handleRemove = () => {
    if (!chat) return;
    setDisabled(true);
    fetcher.submit(
      { id: chat.id },
      {
        method: 'delete',
        action: `/ai/chats/${chat.id}`,
      },
    );
  };

  // * 닫기시 초기화
  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRemoved(false);
      setDisabled(false);
    }
  }, [open]);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.dialogTitles.delete}</AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">
              {`"${chat?.title}"${t.sideBar.ai.deleteChat}`}
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose
            render={(props) => (
              <Button size="md" variant="outline" disabled={disabled} {...props}>
                {t.words.cancel}
              </Button>
            )}
          />
          <Button
            size="md"
            variant="destructive"
            onClick={handleRemove}
            disabled={disabled}
          >
            {disabled && (
              <LoadingCheck checked={removed} isLoading={isLoading} className="pr-4" />
            )}
            {t.words.delete}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
