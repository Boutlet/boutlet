import { formatUnits } from 'ethers';
import { Fragment, useEffect } from 'react';

import type { Network } from '~/common/network';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Link } from '~/components/ui/link';
import { Skeleton } from '~/components/ui/skeleton';
import {
  type Erc20TransferEvent,
  type Erc721TransferEvent,
} from '~/lib/evm/parse-tx-logs';
import { cn, toComma } from '~/lib/utils';

import EvmAddress from '../../components/evm-address';
import useEvmTxLoaderData from '../hooks/use-evm-tx-loader-data';
import { useTokenMetadata } from '../hooks/use-token-metadata';

interface Props {
  network: Network;
  erc20Transfers?: Erc20TransferEvent[];
  erc721Transfers?: Erc721TransferEvent[];
  className?: string;
}

export default function EvmTxTokenTransfers({
  network,
  erc20Transfers = [],
  erc721Transfers = [],
  className,
}: Props) {
  const { t } = useEvmTxLoaderData();

  const [erc20Meta] = useTokenMetadata(
    {
      network,
      contracts: erc20Transfers.map((transfer) => transfer.contract),
    },
    'ERC20',
  );
  const [erc721Meta] = useTokenMetadata(
    {
      network,
      contracts: erc721Transfers.map((transfer) => transfer.contract),
    },
    'ERC721',
  );

  // ? Debug
  useEffect(() => {
    // console.log('erc20Meta', erc20Meta);
    // console.log('erc721Meta', erc721Meta);
  }, [erc20Transfers, erc20Meta, erc721Meta]);

  return (
    <BlurFadeIn>
      <BlurFadeInContent className={className}>
        <h2 className="flex gap-3 text-xl font-medium">
          <span className="text-foreground/70">{t.explorer.tokenTransfers}</span>
        </h2>
        <div className="mt-4 rounded-lg border">
          {/* 전송내역 */}
          <div className="px-5 pt-8 pb-10">
            <div className="grid grid-cols-1 gap-4 @4xl:grid-cols-3">
              {/* From */}
              <div className="hidden @4xl:block">
                <h4 className="text-sm leading-[22px] font-medium text-muted-foreground">
                  {t.explorer.from}
                </h4>
              </div>
              {/* To */}
              <div className="hidden @4xl:block">
                <h4 className="text-sm leading-[22px] font-medium text-muted-foreground">
                  {t.explorer.to}
                </h4>
              </div>
              {/* transfer */}
              <div className="hidden flex-col items-end @4xl:flex">
                <h4 className="text-sm leading-[22px] font-medium text-muted-foreground">
                  {t.explorer.transfer}
                </h4>
              </div>
              {!erc20Meta &&
                !erc721Meta &&
                erc20Transfers.map((_, index) => (
                  <Fragment key={index}>
                    <div>
                      <Skeleton className="h-5 w-48" />
                    </div>
                    <div>
                      <Skeleton className="h-5 w-48" />
                    </div>
                    <div className="flex justify-end">
                      <Skeleton className="h-5 w-24" />
                    </div>
                  </Fragment>
                ))}

              {/* ERC-20 */}
              {erc20Meta &&
                erc20Transfers
                  .sort((a, b) => a.contract.localeCompare(b.contract))
                  .map((transfer, index) => {
                    const meta = erc20Meta?.find((m) => m.address === transfer.contract);
                    const decimals = meta?.decimals ?? 18;
                    const formattedValue = toComma(
                      formatUnits(transfer.value, decimals),
                      decimals > 18 ? 18 : decimals,
                      decimals > 18 ? 18 : decimals,
                    );
                    return (
                      <Fragment key={index}>
                        {/* From */}
                        <div
                          className={cn({
                            'border-t pt-6 @4xl:border-none @4xl:pt-0': index !== 0,
                          })}
                        >
                          <h4 className="mb-1 text-sm leading-[22px] font-medium text-muted-foreground @4xl:hidden">
                            {t.explorer.from}
                          </h4>
                          <EvmAddress
                            network={network}
                            address={transfer.from}
                            mobileTruncateLength={32}
                            truncateLength={32}
                            isLink
                          />
                        </div>
                        {/* To */}
                        <div>
                          <h4 className="mb-1 text-sm leading-[22px] font-medium text-muted-foreground @4xl:hidden">
                            {t.explorer.to}
                          </h4>
                          <EvmAddress
                            network={network}
                            address={transfer.to}
                            mobileTruncateLength={32}
                            truncateLength={32}
                            isLink
                          />
                        </div>
                        {/* transfer */}
                        <div
                          className={cn({
                            'mb-6 @4xl:mb-0':
                              index !== erc20Transfers.length - 1 ||
                              erc721Transfers.length > 0,
                          })}
                        >
                          <h4 className="mb-1 text-right text-sm leading-[22px] font-medium text-muted-foreground @4xl:hidden">
                            {t.explorer.transfer}
                          </h4>
                          <div className="flex justify-end">
                            <p className="flex gap-1 text-sm">
                              <span className="font-medium">{formattedValue}</span>
                              <Link
                                to={{
                                  pathname: `/blockchains/explorer/${network}/tokens/${transfer.contract}`,
                                }}
                              >
                                <span
                                  className={`ml-[3px] text-${network === 'base' ? 'base-net' : network} hover:underline`}
                                >
                                  {meta ? meta.symbol : 'UNKNOWN'}
                                </span>
                              </Link>
                            </p>
                          </div>
                        </div>
                      </Fragment>
                    );
                  })}

              {/* ERC-721 */}
              {erc721Meta &&
                erc721Transfers
                  .sort((a, b) => a.contract.localeCompare(b.contract))
                  .map((transfer, index) => {
                    const meta = erc721Meta?.find((m) => m.address === transfer.contract);
                    return (
                      <Fragment key={index}>
                        {/* From */}
                        <div
                          className={cn({
                            'border-t pt-6 @4xl:border-none @4xl:pt-0':
                              index !== 0 || erc20Transfers.length > 0,
                          })}
                        >
                          <h4 className="mb-1 text-sm leading-[22px] font-medium text-muted-foreground @4xl:hidden">
                            {t.explorer.from}
                          </h4>
                          <EvmAddress
                            network={network}
                            address={transfer.from}
                            mobileTruncateLength={32}
                            truncateLength={32}
                            isLink
                          />
                        </div>
                        {/* To */}
                        <div>
                          <h4 className="mb-1 text-sm leading-[22px] font-medium text-muted-foreground @4xl:hidden">
                            {t.explorer.to}
                          </h4>
                          <EvmAddress
                            network={network}
                            address={transfer.to}
                            mobileTruncateLength={32}
                            truncateLength={32}
                            isLink
                          />
                        </div>
                        {/* transfer */}
                        <div
                          className={cn({
                            'mb-6 @4xl:mb-0': index !== erc721Transfers.length - 1,
                          })}
                        >
                          <h4 className="mb-1 text-right text-sm leading-[22px] font-medium text-muted-foreground @4xl:hidden">
                            {t.explorer.transfer}
                          </h4>
                          <div className="flex justify-end">
                            <p className="flex gap-1 text-sm">
                              <span className="font-medium">#{transfer.tokenId}</span>
                              <Link
                                to={{
                                  pathname: `/blockchains/explorer/${network}/tokens/${transfer.contract}`,
                                }}
                              >
                                <span
                                  className={`ml-[3px] text-${network === 'base' ? 'base-net' : network} hover:underline`}
                                >
                                  {meta?.name ?? meta?.symbol ?? 'UNKNOWN'}
                                </span>
                              </Link>
                            </p>
                          </div>
                        </div>
                      </Fragment>
                    );
                  })}
            </div>
          </div>
        </div>
      </BlurFadeInContent>
    </BlurFadeIn>
  );
}
