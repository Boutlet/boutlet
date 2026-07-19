import { Exchange } from '~/common/constants';
import { Button } from '~/components/ui/button';
import { SheetTrigger } from '~/components/ui/sheet';

import useCryptoLoaderData from '../../hooks/use-crypto-loader-data';
import TickerExchanges from './ticker-exchanges';

interface Props {
  exchanges: Exchange[];
}

export default function TickerExchangesSettingsTrigger({ exchanges }: Props) {
  const { t } = useCryptoLoaderData();

  return (
    <SheetTrigger
      render={(props) => (
        <Button variant="secondary" {...props}>
          <TickerExchanges exchanges={exchanges} />
          {t.words.exchanges}
        </Button>
      )}
    />
  );
}
