import type { Language } from '~/common/config';
import type { Exchange } from '~/common/constants';
import type useRootLoaderData from '~/hooks/use-root-loader-data';
import type { WebSocketStatus } from '~/hooks/use-websoket';

export const connectWsToastMessage = (
  t: ReturnType<typeof useRootLoaderData>['t'],
  lang: Language,
  ex: Exchange,
  status: WebSocketStatus,
) => {
  const data = {
    type: 'network',
    category: 'exchange',
    priority: 1,
    language: lang,
    exchange: ex,
    status: 'open',
  };
  return {
    loading: {
      description:
        lang === 'ko'
          ? `${t.exchanges[ex]}${t.exchangeWs.connectingTo}`
          : `${status === 'idle' ? t.exchangeWs.connectingTo : t.exchangeWs.reconnectingTo}${t.exchanges[ex]}...`,
    },
    success: {
      description:
        lang === 'ko'
          ? `${t.exchanges[ex]}${t.exchangeWs.connected}`
          : `${t.exchangeWs.connected}${t.exchanges[ex]}.`,
      data,
    },
    error: {
      description:
        lang === 'ko'
          ? `${t.exchanges[ex]}${t.exchangeWs.errorConnecting}`
          : `${t.exchangeWs.errorConnecting}${t.exchanges[ex]}.`,
      data: { ...data, status: 'closed' },
    },
  };
};

export const closeWsToastMessage = (
  t: ReturnType<typeof useRootLoaderData>['t'],
  lang: Language,
  ex: Exchange,
) => {
  return {
    type: 'info',
    description:
      lang === 'ko'
        ? `${t.exchanges[ex]}${t.exchangeWs.closed}`
        : `${t.exchangeWs.closed}${t.exchanges[ex]}.`,
    data: {
      type: 'network',
      category: 'exchange',
      priority: 1,
      language: lang,
      exchange: ex,
      status: 'closed',
    },
  };
};

export const disconnectedWsToastMessage = (
  t: ReturnType<typeof useRootLoaderData>['t'],
  lang: Language,
  ex: Exchange,
) => {
  return {
    type: 'error',
    description:
      lang === 'ko'
        ? `${t.exchanges[ex]}${t.exchangeWs.disconnected}`
        : `${t.exchangeWs.disconnected}${t.exchanges[ex]}.`,
    data: {
      type: 'network',
      category: 'exchange',
      priority: 1,
      language: lang,
      exchange: ex,
      status: 'closed',
    },
  };
};
