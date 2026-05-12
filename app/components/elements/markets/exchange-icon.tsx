import { useMemo } from 'react';

import { DataSource, Exchange, ExchangeType } from '~/common/constants';
import Binance from '~/components/svg/exchanges/binance.svg?react';
import Bitbank from '~/components/svg/exchanges/bitbank.svg?react';
import Bithumb from '~/components/svg/exchanges/bithumb.svg?react';
import Coinbase from '~/components/svg/exchanges/coinbase.svg?react';
import Coinone from '~/components/svg/exchanges/coinone.svg?react';
import Kraken from '~/components/svg/exchanges/kraken.svg?react';
import Okx from '~/components/svg/exchanges/okx.svg?react';
import Orca from '~/components/svg/exchanges/orca.svg?react';
import Raydium from '~/components/svg/exchanges/raydium.svg?react';
import TradingView from '~/components/svg/exchanges/trading-view.svg?react';
import Uniswap from '~/components/svg/exchanges/uniswap.svg?react';
import Upbit from '~/components/svg/exchanges/upbit.svg?react';
import { cn } from '~/lib/utils';

import { Button } from '../../ui/button';

interface ExchangeIconProps {
  exchange: string;
  className?: string;
}

export const ExchangeIcon = ({ exchange, className }: ExchangeIconProps) => {
  switch (exchange) {
    case Exchange.COINBASE:
      return <Coinbase className={className} />;
    case Exchange.BINANCE:
      return <Binance className={className} />;
    case Exchange.UPBIT:
      return <Upbit className={className} />;
    case Exchange.BITHUMB:
      return <Bithumb className={className} />;
    case Exchange.COINONE:
      return <Coinone className={className} />;
    case Exchange.KRAKEN:
      return <Kraken className={className} />;
    case Exchange.OKX:
      return <Okx className={className} />;
    case Exchange.BITBANK:
      return <Bitbank className={className} />;
    case Exchange.UNISWAP:
      return <Uniswap className={className} />;
    case Exchange.RAYDIUM:
      return <Raydium className={className} />;
    case Exchange.ORCA:
      return <Orca className={className} />;
    case DataSource.TRADING_VIEW:
      return <TradingView className={className} />;
    default:
      return null;
  }
};

interface ExchangeIconButtonProps extends ExchangeIconProps {
  size:
    | 'icon-xs'
    | 'icon-xs-tight'
    | 'icon-sm'
    | 'icon-sm-fit'
    | 'icon-sm-tight'
    | 'icon-fit'
    | 'icon'
    | 'icon-tight'
    | 'icon-lg-fit'
    | 'icon-lg'
    | 'icon-xl-fit'
    | 'icon-xl'
    | 'icon-2xl-fit'
    | 'icon-2xl'
    | 'icon-3xl-fit'
    | 'icon-3xl'
    | 'icon-4xl-fit'
    | 'icon-4xl';
}

export const ExchangeIconButton = ({
  exchange,
  className,
  size = 'icon-lg',
}: ExchangeIconButtonProps) => {
  return (
    <Button variant="ghost" size={size} className={className}>
      <ExchangeIcon exchange={exchange} />
    </Button>
  );
};

interface ExchangeIconProjectProps extends ExchangeIconButtonProps {
  href: string;
}

export const ExchangeIconProject = ({
  exchange,
  className,
  size,
  href,
}: ExchangeIconProjectProps) => {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      <ExchangeIconButton
        exchange={exchange}
        size={size}
        className={cn('cursor-pointer', className)}
      />
    </a>
  );
};

interface ExchangeIconExternalProps extends ExchangeIconButtonProps {
  exchangeType?: ExchangeType;
  base: string;
  quote: string;
}

export const ExchangeIconExternal = ({
  exchange,
  // exchangeType = ExchangeType.SPOT,
  className,
  size,
  base,
  quote,
}: ExchangeIconExternalProps) => {
  const href = useMemo(() => {
    switch (exchange) {
      case Exchange.COINBASE: {
        return `https://www.coinbase.com/advanced-trade/spot/${base}-${quote}`;
      }
      case Exchange.BINANCE: {
        return `https://www.binance.com/en/trade/${base}_${quote}?type=spot`;
      }
      case Exchange.UPBIT: {
        return `https://upbit.com/exchange?code=CRIX.UPBIT.${quote}-${base}`;
      }
      case Exchange.BITHUMB: {
        return `https://www.bithumb.com/react/trade/order/${base}-${quote}`;
      }
      case Exchange.KRAKEN: {
        return `https://pro.kraken.com/app/trade/${base}-${quote}`;
      }
      case Exchange.OKX: {
        return `https://www.okx.com/trade-spot/${base}-${quote}`;
      }
      case Exchange.BITBANK: {
        return `https://app.bitbank.cc/trade/${base.toLowerCase()}_${quote.toLowerCase()}`;
      }
      case Exchange.COINONE: {
        return `https://coinone.co.kr/exchange/trade/${base}-${quote}`;
      }
      case Exchange.FX_IDC: {
        return `https://www.tradingview.com/symbols/${base}${quote}/?exchange=FX_IDC`;
      }
      case DataSource.TRADING_VIEW: {
        return `https://www.tradingview.com/symbols/${base}${quote}/?exchange=CRYPTO`;
      }
      default: {
        return '';
      }
    }
  }, [exchange, base, quote]);

  return (
    <ExchangeIconProject
      exchange={exchange}
      size={size}
      href={href}
      className={className}
    />
  );
};
