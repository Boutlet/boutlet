import CopyCheck from '~/components/motion/icons/copy-check';
import { Button } from '~/components/ui/button';
import useClipboard from '~/hooks/use-clipboard';
import { cn, truncateString } from '~/lib/utils';

interface Props {
  address: string;
  mobileTruncateLength?: number;
  className?: string;
}

export default function BitcoinAddress({
  address,
  mobileTruncateLength = 16,
  className,
}: Props) {
  const { copy, isCopied } = useClipboard(1500);

  return (
    <p className={cn('flex items-center gap-1.5 text-sm tracking-tight', className)}>
      <span className="@lg:hidden">{truncateString(address, mobileTruncateLength)}</span>
      <span className="hidden @lg:inline">
        {address.length > 40 ? truncateString(address, 40) : address}
      </span>
      <Button variant="ghost" size="icon-xs-fit" onClick={() => copy(address)}>
        <CopyCheck className="text-foreground/70" isCopied={isCopied} />
      </Button>
    </p>
  );
}
