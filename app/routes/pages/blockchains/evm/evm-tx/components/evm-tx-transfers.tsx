import { formatUnits, type TransactionResponse } from 'ethers';
import { useMemo } from 'react';

import type { Network } from '~/common/network';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Badge } from '~/components/ui/badge';
import { decodeTxMethod } from '~/lib/evm/decode-tx-methd';
import { classifyTxSync } from '~/lib/evm/evm';
import { toComma } from '~/lib/utils';

import EvmAddress from '../../components/evm-address';
import useEvmTxLoaderData from '../hooks/use-evm-tx-loader-data';

interface Props {
  network: Network;
  tx: TransactionResponse;
  className?: string;
}

export default function EvmTxTransfers({ network, tx, className }: Props) {
  const { t } = useEvmTxLoaderData();
  const txClass = classifyTxSync(tx);
  const txClassVariant = useMemo(() => {
    switch (txClass) {
      case 'ETH_TRANSFER':
        return 'success';
      case 'NONCE_BUMP':
        return 'warning';
      case 'CONTRACT_CALL_LIKELY':
        return 'info';
      default:
        return 'outline';
    }
  }, [txClass]);
  const txMethod = decodeTxMethod(tx);
  const toLabel = useMemo(() => {
    switch (txClass) {
      case 'CONTRACT_CREATION':
        return t.evmTxKinds.CONTRACT_CREATION;
      case 'CONTRACT_CALL_LIKELY':
        return t.explorer.contract;
      default:
        return t.explorer.to;
    }
  }, [t, txClass]);

  return (
    <BlurFadeIn>
      <BlurFadeInContent key={tx.hash} className={className}>
        <h2 className="flex items-center gap-2.5 text-xl font-medium">
          <span className="text-foreground/70">{t.explorer.transfers}</span>
          <Badge variant={txClassVariant}>
            {t.evmTxKinds[txClass] ?? t.evmTxKinds.UNKNOWN}
          </Badge>
        </h2>
        <div className="mt-4 rounded-lg border">
          {/* 전송내역 */}
          <div className="px-5 pt-8 pb-10">
            <div className="grid grid-cols-1 gap-4 @4xl:grid-cols-3 @4xl:gap-14">
              {/* From */}
              <div>
                <h4 className="mb-1 text-sm leading-[22px] font-medium text-muted-foreground @4xl:mb-4">
                  {t.explorer.from}
                </h4>
                <EvmAddress
                  network={network}
                  address={tx.from}
                  mobileTruncateLength={32}
                  truncateLength={32}
                  isLink
                />
              </div>
              {/* To */}
              <div>
                <h4 className="mb-1 flex items-center gap-2 text-sm leading-[22px] font-medium text-muted-foreground @4xl:mb-4">
                  {toLabel}
                  {txMethod.kind === 'call' && (
                    <Badge variant={txMethod.functionName ? 'secondary' : 'outline'}>
                      {txMethod.functionName || txMethod.selector}
                    </Badge>
                  )}
                </h4>
                {tx.to ? (
                  <EvmAddress
                    network={network}
                    address={tx.to}
                    mobileTruncateLength={32}
                    truncateLength={32}
                    isLink
                  />
                ) : (
                  <p>{t.evmTxKinds.CONTRACT_CREATION}</p>
                )}
              </div>
              {/* transfer */}
              <div className="flex flex-col items-end">
                <h4 className="mb-1 text-sm leading-[22px] font-medium text-muted-foreground @4xl:mb-4">
                  {t.explorer.transfer}
                </h4>
                <div className="flex justify-end">
                  <p className="text-sm">
                    <span className="font-medium">
                      {toComma(formatUnits(tx.value, 'ether'), 18, 18)}
                    </span>
                    <span className="ml-0.5 text-xs text-foreground/70">ETH</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </BlurFadeInContent>
    </BlurFadeIn>
  );
}
