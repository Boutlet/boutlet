import { Maximize } from 'lucide-react';
import { memo, useCallback, useEffect, useRef } from 'react';

import { ExchangeType } from '~/common/constants';

interface Props {
  exchange?: string;
  exchangeType: ExchangeType;
  pair: string;
  theme?: 'light' | 'dark';
}

const TradingViewWidget = ({ exchange, exchangeType, pair, theme = 'light' }: Props) => {
  const container = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (container.current) {
      (container.current as any).innerHTML = ''; // Clear the container before appending new script
    }
    const tvExchange = exchange ?? 'CRYPTO';
    const tvSymbol =
      exchangeType === ExchangeType.SPOT
        ? `${tvExchange}:${pair?.replace('-', '') ?? 'BTCUSD'}`
        : `${tvExchange}:${pair?.replace('-', '') ?? 'BTCUSD'}.P`;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'Asia/Seoul';

    const script = document.createElement('script');
    script.src =
      'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.type = 'text/javascript';
    script.async = true;

    script.innerHTML = `
      {
        "autosize": true,
        "width": "100%",
        "height": "100%",
        "backgroundColor": "${theme === 'dark' ? '#0c0f16' : '#fafafa'}",
        "symbol": "${tvSymbol}",
        "interval": "30",
        "timezone": "${timeZone}",
        "theme": "${theme}",
        "style": "1",
        "locale": "en",
        "hide_side_toolbar": false,
        "allow_symbol_change": false,
        "calendar": false,
        "support_host": "https://www.tradingview.com"
      }`;

    (container.current as any)?.appendChild(script);
  }, [exchange, exchangeType, pair, theme]);

  const fullscreen = useCallback((element) => {
    if (!element) return;
    if (element.requestFullscreen) return element.requestFullscreen();
    if (element.webkitRequestFullscreen) return element.webkitRequestFullscreen();
    if (element.mozRequestFullScreen) return element.mozRequestFullScreen();
    if (element.msRequestFullscreen) return element.msRequestFullscreen();
  }, []);

  return (
    <div className="relative h-[540px] w-full rounded md:h-full">
      <div
        className="tradingview-widget-container"
        ref={container}
        style={{ height: '100%', width: '100%' }}
      >
        <div
          className="tradingview-widget-container__widget"
          style={{ height: 'calc(100% - 32px)', width: '100%' }}
        />
        <div className="tradingview-widget-copyright hidden md:block">
          <a
            href="https://www.tradingview.com/"
            rel="noopener nofollow noreferrer"
            target="_blank"
          >
            <span className="blue-text">Track all markets on TradingView</span>
          </a>
        </div>
      </div>
      <button
        onClick={() => fullscreen(container.current)}
        className="absolute top-[6px] right-[40px] z-100 hidden h-[28px] w-[28px] rounded-sm p-[2px] hover:bg-muted-foreground/10 md:block"
      >
        <Maximize />
      </button>
    </div>
  );
};

export default memo(TradingViewWidget);
