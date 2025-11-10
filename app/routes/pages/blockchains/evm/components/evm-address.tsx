import type { Network } from '~/common/network';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Button } from '~/components/ui/button';
import { Link } from '~/components/ui/link';
import useClipboard from '~/hooks/use-clipboard';
import { cn, truncateString } from '~/lib/utils';

interface Props {
  network: Network;
  address: string;
  isLink?: boolean;
  mobileTruncateLength?: number;
  truncateLength?: number;
  className?: string;
}

export default function EvmAddress({
  network,
  address,
  isLink = false,
  mobileTruncateLength = 16,
  truncateLength = 48,
  className,
}: Props) {
  const { copy, isCopied } = useClipboard(1500);

  return (
    <p className={cn('flex items-center gap-1.5 text-sm tracking-tight', className)}>
      {isLink ? (
        <Link
          to={{
            pathname: `/blockchains/explorer/${network}/addresses/${address}`,
          }}
        >
          <span
            className={`text-${network === 'base' ? 'base-net' : network} hover:underline @3xl:hidden`}
          >
            {truncateString(address, mobileTruncateLength)}
          </span>
          <span
            className={`hidden text-${network === 'base' ? 'base-net' : network} hover:underline @3xl:inline`}
          >
            {address.length > truncateLength
              ? truncateString(address, truncateLength)
              : address}
          </span>
        </Link>
      ) : (
        <>
          <span className="@3xl:hidden">
            {truncateString(address, mobileTruncateLength)}
          </span>
          <span className="hidden @3xl:inline">
            {address.length > truncateLength
              ? truncateString(address, truncateLength)
              : address}
          </span>
        </>
      )}
      <Button variant="ghost" size="icon-xs-fit" onClick={() => copy(address)}>
        <CopyCheck className="text-foreground/70" isCopied={isCopied} />
      </Button>
    </p>
  );
}
