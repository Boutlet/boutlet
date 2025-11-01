import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';

import { toComma } from '~/lib/utils';

import useBitcoinLayoutLoaderData from '../../hooks/use-bitcoin-layout-loader-data';
import BitcoinTransaction from './bitcoin-transaction';

interface Props {
  txCount: number;
  txs: Tx[];
  className?: string;
}

export default function BitcoinTransactionsInfo({ txCount, txs, className }: Props) {
  const { t } = useBitcoinLayoutLoaderData();

  return (
    <div className={className}>
      <h2 className="flex gap-3 text-2xl font-medium">
        <span className="text-foreground/70">{t.explorer.transactions}</span>
        <span>{toComma(txCount)}</span>
      </h2>
      <div className="my-4 space-y-7">
        {txs.length === 0 && <p>{t.explorer.noTransactions}</p>}
        {txs.length > 0 && txs.map((tx, i) => <BitcoinTransaction key={i} tx={tx} />)}
      </div>
    </div>
  );
}
