import { useEffect, useState } from 'react';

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
  onClear: () => void;
}

export default function AlertClearDialog({ open, onOpenChange, onClear }: Props) {
  const { t } = useRootLoaderData();
  const [disabled, setDisabled] = useState(false);

  const handleRemove = () => {
    setDisabled(true);
    onClear();
    onOpenChange(false);
  };

  // * 닫기시 초기화
  useEffect(() => {
    if (open) {
      setDisabled(false);
    }
  }, [open]);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.dialogTitles.clear}</AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">{t.sideBar.alerts.deleteAll}</p>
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
            {t.words.delete}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
