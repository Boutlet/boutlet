import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { calcSatPerVb, toBtc } from '~/lib/bitcoin/bitcoin';
import { toComma } from '~/lib/utils';

import BitcoinAddress from '../../components/bitcoin-address';
import useBitcoinLayoutLoaderData from '../../hooks/use-bitcoin-layout-loader-data';

interface Props {
  tx: Tx;
  className?: string;
}

export default function BitcoinTransfers({ tx, className }: Props) {
  const { t } = useBitcoinLayoutLoaderData();
  const isCoinbase = tx.vin.length > 0 && tx.vin[0].is_coinbase;
  const totalOutput = tx.vout.reduce((sum, output) => sum + output.value, 0);

  return (
    <BlurFadeIn>
      <BlurFadeInContent key={tx.txid}>
        <div className={className}>
          <h2 className="flex gap-3 text-xl font-medium">
            <span className="text-foreground/70">{t.explorer.transfers}</span>
          </h2>
          <div className="my-4 rounded-lg border">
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
                          <BitcoinAddress
                            address={input.prevout.scriptpubkey_address}
                            isLink
                          />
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
                        <span className="font-medium">
                          {toComma(toBtc(tx.fee), 8, 8)}
                        </span>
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
        </div>
      </BlurFadeInContent>
    </BlurFadeIn>
  );
}
