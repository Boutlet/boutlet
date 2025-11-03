import CopyCheck from '~/components/motion/icons/copy-check';
import { Button } from '~/components/ui/button';
import { Link } from '~/components/ui/link';
import useClipboard from '~/hooks/use-clipboard';
import { cn, truncateString } from '~/lib/utils';

interface Props {
  address: string;
  isLink?: boolean;
  mobileTruncateLength?: number;
  className?: string;
}

export default function BitcoinAddress({
  address,
  isLink = false,
  mobileTruncateLength = 16,
  className,
}: Props) {
  const { copy, isCopied } = useClipboard(1500);

  return (
    <p className={cn('flex items-center gap-1.5 text-sm tracking-tight', className)}>
      {isLink ? (
        <Link
          to={{
            pathname: `/blockchains/explorer/bitcoin/addresses/${address}`,
          }}
        >
          <span className="text-bitcoin hover:underline @lg:hidden dark:text-bitcoin/90">
            {truncateString(address, mobileTruncateLength)}
          </span>
          <span className="hidden text-bitcoin hover:underline @lg:inline dark:text-bitcoin/90">
            {address.length > 40 ? truncateString(address, 40) : address}
          </span>
        </Link>
      ) : (
        <>
          <span className="@lg:hidden">
            {truncateString(address, mobileTruncateLength)}
          </span>
          <span className="hidden @lg:inline">
            {address.length > 40 ? truncateString(address, 40) : address}
          </span>
        </>
      )}
      <Button variant="ghost" size="icon-xs-fit" onClick={() => copy(address)}>
        <CopyCheck className="text-foreground/70" isCopied={isCopied} />
      </Button>
    </p>
  );
}
