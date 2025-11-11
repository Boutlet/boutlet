import { Block, formatUnits, type TransactionResponse } from 'ethers';
import { useMemo } from 'react';
import { MdAccessTime } from 'react-icons/md';

import type { Network } from '~/common/network';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Link } from '~/components/ui/link';
import useClipboard from '~/hooks/use-clipboard';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import { decodeTxMethod } from '~/lib/evm/decode-tx-methd';
import { classifyTxSync } from '~/lib/evm/evm';
import { toComma, truncateString } from '~/lib/utils';

import useEvmLayoutLoaderData from '../hooks/use-evm-layout-loader-data';
import EvmAddress from './evm-address';

interface Props {
  network: Network;
  block: Block;
  tx: TransactionResponse;
}

export default function EvmTransaction({ network, block, tx }: Props) {
  const { t } = useEvmLayoutLoaderData();
  const [language] = useLanguage();
  const { copy, isCopied } = useClipboard(1500);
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
    <div className="rounded-lg border">
      {/* 해더 */}
      <div className="flex flex-col justify-between gap-1 bg-accent/40 px-5 py-4 @4xl:flex-row @4xl:items-center">
        <h3 className="flex items-center gap-1.5">
          <Link to={{ pathname: `/blockchains/explorer/${network}/txs/${tx.hash}` }}>
            <p
              className={`tracking-tight break-all text-${network === 'base' ? 'base-net' : network} hover:underline`}
            >
              <span className="@2xl:hidden">{truncateString(tx.hash, 32)}</span>
              <span className="hidden @2xl:inline">{tx.hash}</span>
            </p>
          </Link>
          <Button variant="ghost" size="icon-xs" onClick={() => copy(tx.hash)}>
            <CopyCheck className="text-foreground/70" isCopied={isCopied} />
          </Button>
        </h3>
        <time className="flex items-center gap-1.5 text-sm text-foreground/70">
          <MdAccessTime />
          <p className="flex items-center">
            <span>{getTimeAgo(new Date(block.timestamp * 1000), language)}</span>
            <span className="ml-1">
              ({new Date(block.timestamp * 1000).toLocaleString(language)})
            </span>
          </p>
        </time>
      </div>
      {/* 전송내역 */}
      <div className="px-5 pt-8 pb-10">
        <div className="grid grid-cols-2 gap-8 @4xl:grid-cols-2 @4xl:gap-14">
          {/* From */}
          <div>
            <h4 className="mb-3 flex items-center gap-2 text-sm leading-[22px] font-medium text-muted-foreground">
              {t.explorer.from}
              <Badge variant={txClassVariant}>
                {t.evmTxKinds[txClass] ?? t.evmTxKinds.UNKNOWN}
              </Badge>
            </h4>
            <EvmAddress network={network} address={tx.from} isLink />
          </div>
          {/* To */}
          <div>
            <h4 className="mb-3 flex items-center gap-2 text-sm leading-[22px] font-medium text-muted-foreground">
              {toLabel}
              {txMethod.kind === 'call' && (
                <Badge variant={txMethod.functionName ? 'secondary' : 'outline'}>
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
        </div>
      </div>
      {/* 푸터 */}
      <div className="flex items-center justify-between gap-8 border-t px-5 py-4">
        {/* 수수료 */}
        <div className="hidden items-center gap-4 @xl:flex">
          <div className="flex items-baseline gap-1">
            <p className="text-sm text-muted-foreground">{t.explorer.gasLimit}:</p>
            <p className="text-sm">
              <span className="font-medium">{toComma(tx.gasLimit.toString(), 0)}</span>
            </p>
          </div>
        </div>
        {/* 전송 수량 */}
        <div>
          <p className="text-sm">
            <span className="font-medium">
              {toComma(formatUnits(tx.value, 'ether'), 18, 18)}
            </span>
            <span className="ml-0.5 text-xs text-foreground/70">ETH</span>
          </p>
        </div>
      </div>
    </div>
  );
}
