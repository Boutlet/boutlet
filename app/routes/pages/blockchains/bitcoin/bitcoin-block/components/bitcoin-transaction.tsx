import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';
import { MdAccessTime } from 'react-icons/md';

import CopyCheck from '~/components/motion/icons/copy-check';
import { Button } from '~/components/ui/button';
import { Link } from '~/components/ui/link';
import useClipboard from '~/hooks/use-clipboard';
import { useLanguage } from '~/hooks/use-language';
import { calcSatPerVb, toBtc } from '~/lib/bitcoin/bitcoin';
import { getTimeAgo } from '~/lib/date';
import { toComma, truncateString } from '~/lib/utils';

import BitcoinAddress from '../../components/bitcoin-address';
import useBitcoinLayoutLoaderData from '../../hooks/use-bitcoin-layout-loader-data';

interface Props {
  tx: Tx;
}

export default function BitcoinTransaction({ tx }: Props) {
  const { t } = useBitcoinLayoutLoaderData();
  const [language] = useLanguage();
  const { copy, isCopied } = useClipboard(1500);
  const isCoinbase = tx.vin.length > 0 && tx.vin[0].is_coinbase;
  const totalOutput = tx.vout.reduce((sum, output) => sum + output.value, 0);

  return (
    <div className="rounded-lg border">
      {/* 해더 */}
      <div className="flex flex-col justify-between gap-1 bg-accent/40 px-5 py-4 @4xl:flex-row @4xl:items-center">
        <h3 className="flex items-center gap-1.5">
          <Link to={{ pathname: `/blockchains/explorer/bitcoin/txs/${tx.txid}` }}>
            <p className="tracking-tight break-all text-bitcoin hover:underline dark:text-bitcoin/90">
              <span className="@2xl:hidden">{truncateString(tx.txid, 32)}</span>
              <span className="hidden @2xl:inline">{tx.txid}</span>
            </p>
          </Link>
          <Button variant="ghost" size="icon-xs" onClick={() => copy(tx.txid)}>
            <CopyCheck className="text-foreground/70" isCopied={isCopied} />
          </Button>
        </h3>
        <time className="flex items-center gap-1.5 text-sm text-foreground/70">
          <MdAccessTime />
          <p className="flex items-center">
            <span>{getTimeAgo(new Date(tx.status.block_time * 1000), language)}</span>
            <span className="ml-1">
              ({new Date(tx.status.block_time * 1000).toLocaleString(language)})
            </span>
          </p>
        </time>
      </div>
      {/* 전송내역 */}
      <div className="px-5 pt-8 pb-10">
        <div className="grid grid-cols-1 gap-14 @4xl:grid-cols-2">
          {/* vin */}
          <div>
            <h4 className="mb-3 text-sm font-medium text-muted-foreground">
              {t.explorer.from}
            </h4>
            {isCoinbase ? (
              <p>
                {t.explorer.coinbase} ({t.explorer.newlyGeneratedCoins})
              </p>
            ) : (
              <ul className="space-y-2">
                {tx.vin.map((input, index) => (
                  <li key={index} className="flex justify-between">
                    <BitcoinAddress address={input.prevout.scriptpubkey_address} isLink />
                    <p className="text-sm">
                      <span className="font-medium">
                        {toComma(toBtc(input.prevout.value), 8, 8)}
                      </span>
                      <span className="ml-0.5 text-xs text-foreground/70">BTC</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {/* vout */}
          <div>
            <h4 className="mb-3 text-sm font-medium text-muted-foreground">
              {t.explorer.to}
            </h4>
            <ul className="space-y-2">
              {tx.vout.map((output, index) =>
                output.scriptpubkey_address ? (
                  <li key={index} className="flex justify-between">
                    <BitcoinAddress address={output.scriptpubkey_address} isLink />
                    <p className="text-sm">
                      <span className="font-medium">
                        {toComma(toBtc(output.value), 8, 8)}
                      </span>
                      <span className="ml-0.5 text-xs text-foreground/70">BTC</span>
                    </p>
                  </li>
                ) : (
                  <li key={index} className="flex justify-between">
                    <p className="text-sm">OP_RETURN</p>
                    <p className="text-sm">
                      <span className="font-medium">
                        {toComma(toBtc(output.value), 8, 8)}
                      </span>
                      <span className="ml-0.5 text-xs text-foreground/70">BTC</span>
                    </p>
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>
      </div>
      {/* 푸터 */}
      <div className="flex items-center justify-between border-t px-5 py-4">
        {/* 수수료 */}
        <div className="flex items-center gap-4">
          {tx.fee > 0 && (
            <>
              <div className="flex items-baseline gap-1">
                <p className="text-sm text-muted-foreground">{t.explorer.fee}:</p>
                <p className="text-sm">
                  <span className="font-medium">{toComma(toBtc(tx.fee), 8, 8)}</span>
                  <span className="ml-0.5 text-xs text-foreground/70">BTC</span>
                </p>
              </div>
              <div className="hidden items-baseline gap-1 @xl:flex">
                <p className="text-sm text-muted-foreground">{t.explorer.rate}:</p>
                <p className="text-sm">
                  <span className="font-medium">
                    {toComma(calcSatPerVb(tx.fee, tx.weight), 1)}
                  </span>
                  <span className="ml-0.5 text-xs text-foreground/70">sat/vB</span>
                </p>
              </div>
            </>
          )}
        </div>
        {/* 전송 수량 */}
        <div>
          <p className="text-sm">
            <span className="font-medium">{toComma(toBtc(totalOutput), 8, 8)}</span>
            <span className="ml-0.5 text-xs text-foreground/70">BTC</span>
          </p>
        </div>
      </div>
    </div>
  );
}
