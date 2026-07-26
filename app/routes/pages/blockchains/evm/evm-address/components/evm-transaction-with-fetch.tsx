import { formatUnits, type TransactionResponse } from 'ethers';
import { useEffect, useMemo, useState } from 'react';
import { MdAccessTime } from 'react-icons/md';
import { Link } from 'react-router';

import type { MoralisWalletHistory } from '~/.server/services/moralis/types/moralis-wallet-history';
import type { Network } from '~/common/network';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import useClipboard from '~/hooks/use-clipboard';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import { decodeTxMethod } from '~/lib/evm/decode-tx-methd';
import { classifyTxSync } from '~/lib/evm/evm';
import { evmTransaction } from '~/lib/nodes/ethers/ethers-blocks';
import { withEvmProviderRetry } from '~/lib/nodes/ethers/ethers-retry';
import { toComma, truncateString } from '~/lib/utils';

import EvmAddress from '../../components/evm-address';
import useEvmAddressLoaderData from '../hooks/use-evm-tx-loader-data';

interface Props {
  txHash: string;
  history: MoralisWalletHistory;
}

export default function EvmTransactionWithFetch({ txHash, history }: Props) {
  const { t, network } = useEvmAddressLoaderData();
  const [language] = useLanguage();
  const { copy, isCopied } = useClipboard(1500);
  const [tx, setTx] = useState<TransactionResponse | null>(null);
  useEffect(() => {
    withEvmProviderRetry(network as Network, evmTransaction as any, [txHash]).then(
      (fetchedTx) => {
        setTx(fetchedTx as any);
      },
    );
  }, [network, txHash]);

  const txClass = useMemo(() => {
    if (!tx) return null;
    return classifyTxSync(tx);
  }, [tx]);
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
  const txMethod = useMemo(() => {
    if (!tx) return null;
    return decodeTxMethod(tx);
  }, [tx]);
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
    <div className="rounded-lg border">
      {/* 해더 */}
      <div className="flex flex-col justify-between gap-1 bg-accent/40 px-5 py-4 @4xl:flex-row @4xl:items-center">
        <h3 className="flex items-center gap-1.5">
          <Link to={{ pathname: `/blockchains/explorer/${network}/txs/${txHash}` }}>
            <p
              className={`tracking-tight break-all text-${network === 'base' ? 'base-net' : network} hover:underline`}
            >
              <span className="@2xl:hidden">{truncateString(txHash, 32)}</span>
              <span className="hidden @2xl:inline">{txHash}</span>
            </p>
          </Link>
          <Button variant="ghost" size="icon-xs" onClick={() => copy(txHash)}>
            <CopyCheck className="text-foreground/70" isCopied={isCopied} />
          </Button>
        </h3>
        {tx ? (
          <time className="flex items-center gap-1.5 text-sm text-foreground/70">
            <MdAccessTime />
            <p className="flex items-center">
              <span>{getTimeAgo(new Date(history.block_timestamp), language)}</span>
              <span className="ml-1">
                ({new Date(history.block_timestamp).toLocaleString(language)})
              </span>
            </p>
          </time>
        ) : (
          <Skeleton className="h-5 w-20" />
        )}
      </div>
      {/* 전송내역 */}
      <div className="px-5 pt-8 pb-10">
        <div className="grid grid-cols-2 gap-8 @4xl:grid-cols-2 @4xl:gap-14">
          {/* From */}
          {tx ? (
            <div>
              <h4 className="mb-3 flex items-center gap-2 text-sm leading-5.5 font-medium text-muted-foreground">
                {t.explorer.from}
                <Badge variant={txClassVariant}>
                  {t.evmTxKinds[txClass] ?? t.evmTxKinds.UNKNOWN}
                </Badge>
              </h4>
              <EvmAddress network={network} address={tx.from} isLink />
            </div>
          ) : (
            <div>
              <Skeleton className="mb-3 h-5.5 w-32" />
              <Skeleton className="h-5 w-48" />
            </div>
          )}
          {/* To */}
          {tx ? (
            <div>
              <h4 className="mb-3 flex items-center gap-2 text-sm leading-5.5 font-medium text-muted-foreground">
                {toLabel}
                {txMethod.kind === 'call' && (
                  <Badge variant="secondary">
                    {txMethod.functionName || txMethod.selector}
                  </Badge>
                )}
              </h4>
              {tx.to ? (
                <EvmAddress network={network} address={tx.to} isLink />
              ) : (
                <p>{t.evmTxKinds.CONTRACT_CREATION}</p>
              )}
            </div>
          ) : (
            <div>
              <Skeleton className="mb-3 h-5.5 w-32" />
              <Skeleton className="h-5 w-48" />
            </div>
          )}
        </div>
      </div>
      {/* 푸터 */}
      <div className="flex items-center justify-end gap-8 border-t px-5 py-4 @xl:justify-between">
        {/* 수수료 */}
        <div className="hidden items-center gap-4 @xl:flex">
          {tx ? (
            <div className="flex items-baseline gap-1">
              <p className="text-sm text-muted-foreground">{t.explorer.gasLimit}:</p>
              <p className="text-sm">
                <span className="font-medium">{toComma(tx.gasLimit.toString(), 0)}</span>
              </p>
            </div>
          ) : (
            <Skeleton className="h-5 w-20" />
          )}
        </div>
        {/* 전송 수량 */}
        <div>
          {tx ? (
            <p className="text-sm">
              <span className="font-medium">
                {toComma(formatUnits(tx.value, 'ether'), 18, 18)}
              </span>
              <span className="ml-0.5 text-xs text-foreground/70">ETH</span>
            </p>
          ) : (
            <Skeleton className="h-5 w-24" />
          )}
        </div>
      </div>
    </div>
  );
}
