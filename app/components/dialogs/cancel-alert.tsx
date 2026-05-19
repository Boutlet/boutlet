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
  onCancel?: () => void;
}

export default function CancelAlert({ open, onOpenChange, onCancel }: Props) {
  const { t } = useRootLoaderData();

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.words.cancel}</AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">{t.dialogTitles.cancel}</p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose
            render={(props) => (
              <Button size="md" variant="outline" {...props}>
                {t.words.back}
              </Button>
            )}
          />
          <Button size="md" variant="destructive" onClick={onCancel}>
            {t.words.cancel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
