import { Sheet } from '~/components/ui/sheet';

import ChannelSheetContent from './components/channel-sheet-content';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ChannelSheet({ open, onOpenChange }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <ChannelSheetContent open={open} onOpenChange={onOpenChange} />
    </Sheet>
  );
}
