import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';

import { AgentsDiscoverPageLoader } from '~/.server/controllers/agents/agents-discover.controller';
import type { OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import { mergeMeta } from '~/lib/meta';
import { formatQuery } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';
import type { loader as erc8004AgentsListLoader } from '~/routes/apis/agents/erc8004-agents';

import CryptoGrid from '../../markets/crypto/components/grid/crypto-grid';
import Erc8004AgentItem from './components/erc8004-agent-item';
import Erc8004AgentSkeleton from './components/erc8004-agent-skeleton';
import Erc8004Header from './components/erc8004-header';
import Erc8004Networks from './components/filters/erc8004-networks';
import Erc8004Order from './components/filters/erc8004-order';
import Erc8004Search from './components/filters/erc8004-search';

export const loader = AgentsDiscoverPageLoader;

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  const paramsToCheck = ['orderBy', 'networks', 'keyword'];
  return paramsToCheck.some((key) => {
    const currentVal = currentUrl.searchParams.get(key);
    const nextVal = nextUrl.searchParams.get(key);
    return currentVal !== nextVal;
  });
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

export default function AgentsDiscoverPage() {
  const { erc8004Agents: promiseErc8004Agents } = useLoaderData<typeof loader>();
  const [erc8004Agents, setErc8004Agents] = useState<Erc8004Agent[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [queries, _setQueries] = useQueries<{
    orderBy?: OrderBy;
    keyword?: string;
    networks?: Network[];
    group?: string;
    details?: string;
  }>();

  // * 초기화
  useEffect(() => {
    if (promiseErc8004Agents instanceof Promise) {
      promiseErc8004Agents
        .then(({ items, cursor }) => {
          if (erc8004Agents === null && items) {
            setErc8004Agents(items);
            setCursor(cursor || null);
          }
        })
        .catch((error) => console.error(error));
    }
  }, [promiseErc8004Agents, erc8004Agents]);

  // * 쿼리 파라미터가 바뀌면 데이터 초기화
  const reset = () => {
    flushSync(() => {
      setErc8004Agents(null);
      setCursor(null);
    });
    // 스크롤 최상단으로 이동
    const root = document.getElementById('root');
    root?.scrollTo({ top: 0, behavior: 'instant' });
  };
  useEffect(() => {
    reset();
  }, [queries.orderBy, queries.keyword, queries.networks, queries.group]);

  // * 무한 스크롤
  const { fetcher, isLoading } = useEasyFetcher<typeof erc8004AgentsListLoader>(
    (data) => {
      if ('error' in data) return console.error(data.error.message);
      if (data.items?.length > 0) {
        setErc8004Agents((prev) => {
          return [...(prev || []), ...data.items];
        });
        setCursor(data.cursor || null);
      } else {
        setCursor(null);
      }
    },
  );
  const { observerTarget } = useObserver(
    erc8004Agents ?? [],
    () => {
      const query = formatQuery({
        cursor,
        orderBy: queries.orderBy,
        keyword: queries.keyword,
        networks: queries.networks,
        // group: queries.group,
        limit: 30,
      });
      fetcher.load(`/api/agents/erc8004?${query}`);
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  // ? 디버그
  useEffect(() => {
    // console.log('erc8004Agents', erc8004Agents);
  }, [erc8004Agents]);

  return (
    <div className="relative pb-8">
      <Erc8004Header>
        <div className="flex w-full flex-wrap items-start justify-between">
          <div className="flex flex-1">
            <div className="flex flex-1 flex-col items-start @4xl:flex-row @4xl:gap-3">
              <div className="flex w-full justify-between gap-4 @4xl:w-auto">
                {/* <TickerSettingsSheet
                  open={settingsOpen}
                  setOpen={setSettingsOpen}
                  exchanges={exchanges}
                  changeExchanges={changeExchanges}
                />
                <div className="hidden h-9 items-center @4xl:flex">
                  <CryptoCategory />
                </div> */}
                {/* 모바일*/}
                {/* <div className="flex items-center gap-2 @4xl:hidden">
                        <CryptoSearch className="text-xs" />
                        <MobileCryptoFilterButton />
                      </div> */}
                <div className="flex h-9 items-center">
                  <h2 className="text-xl font-medium">ERC-8004 AI Agents</h2>
                </div>
              </div>
            </div>
          </div>
          {/* 모바일 필터 드로워 버튼 */}
          {/* <div className="hidden items-center gap-3 @4xl:flex @5xl:hidden">
                  <CryptoSearch />
                  <MobileCryptoFilterButton />
                </div> */}
          <div className="hidden items-center gap-3 @5xl:flex">
            <Erc8004Search />
            <Erc8004Networks />
            <Erc8004Order />
          </div>
        </div>
        {/* <MobileCryptoFilterDrawer /> */}
      </Erc8004Header>
      <div className="px-4 py-8">
        <CryptoGrid className="mt-5">
          {erc8004Agents?.map((erc8004Agent) => (
            <Erc8004AgentItem key={erc8004Agent.id} agent={erc8004Agent} />
          ))}
          {(!erc8004Agents || isLoading) &&
            Array.from({ length: 30 }).map((_, i) => <Erc8004AgentSkeleton key={i} />)}
          {cursor && <div ref={observerTarget} />}
        </CryptoGrid>
      </div>
    </div>
  );
}
