import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Freeze } from 'react-freeze';
import {
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
  useLocation,
  useNavigationType,
} from 'react-router';

import { erc8004PageLoader } from '~/.server/controllers/data-hub/erc8004.controller';
import type { OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import { mergeMeta } from '~/lib/meta';
import { formatQuery } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import type { loader as erc8004AgentsListLoader } from '~/routes/apis/agents/erc8004-agents-list';
import { useDetailsDialogStore } from '~/stores/use-details-dialog-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import CryptoGrid from '../crypto/components/grid/crypto-grid';
import AgentDetails from './components/details/agent-details';
import Erc8004AgentItem from './components/erc8004-agent-item';
import Erc8004AgentSkeleton from './components/erc8004-agent-skeleton';
import Erc8004Header from './components/erc8004-header';
import Erc8004Group from './components/filters/erc8004-group';
import Erc8004Networks from './components/filters/erc8004-networks';
import Erc8004Order from './components/filters/erc8004-order';
import Erc8004Search from './components/filters/erc8004-search';
import {
  MobileAgentsFilterButton,
  MobileAgentsFilterDrawer,
} from './components/mobile-filters/mobile-filter-drawer';

export const loader = erc8004PageLoader;

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  const paramsToCheck = ['orderBy', 'networks', 'keyword', 'group', 'details'];
  return paramsToCheck.some((key) => {
    const currentVal = currentUrl.searchParams.get(key);
    const nextVal = nextUrl.searchParams.get(key);
    return currentVal !== nextVal;
  });
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

export default function Erc8004Page() {
  const { erc8004Agents: promiseErc8004Agents, details: initialDetails } =
    useLoaderData<typeof loader>();
  const [erc8004Agents, setErc8004Agents] = useState<Erc8004Agent[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [queries, setQueries] = useQueries<{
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
            document.startViewTransition(() => {
              setErc8004Agents(items);
              setCursor(cursor || null);
            });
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
        group: queries.group,
        limit: 40,
      });
      fetcher.load(`/api/agents/erc8004?${query}`);
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  // * 상세 다이얼로그
  const [agent, setAgent] = useState<Erc8004Agent | null>(null);
  const { open, handleOpen, handleClose } = useDetailsDialogStore();
  const [paused, setPaused] = useState(false);
  const opened = useRef(false);
  const handleDetailsOpen = useCallback(
    (ag: Erc8004Agent) => {
      setAgent(ag);
      handleOpen();
      opened.current = true;
      requestAnimationFrame(() => {
        setQueries(() => {
          const params = new URLSearchParams(window.location.search);
          params.set('details', ag.id);
          return params;
        });
      });
    },
    [setQueries, handleOpen],
  );
  const handleDetailsClose = useCallback(() => {
    flushSync(() => document.startViewTransition(() => setPaused(false)));
    setTimeout(() => {
      flushSync(() => handleClose());
    }, 10);
    setTimeout(() => {
      setAgent(null);
    }, 300);
  }, [handleClose]);
  const pauseTimeId = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (open) {
      pauseTimeId.current = setTimeout(() => {
        setPaused(true);
      }, 300);
    } else if (!open && paused) {
      document.startViewTransition(() => setPaused(false));
    }
    if (!open && opened.current) {
      setQueries(() => {
        const params = new URLSearchParams(window.location.search);
        params.delete('details');
        return params;
      });
    }
    return () => {
      if (pauseTimeId.current) {
        clearTimeout(pauseTimeId.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (initialDetails) {
      requestAnimationFrame(() => {
        setAgent(initialDetails);
        handleOpen();
        opened.current = true;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDetails]);
  // 뒤로가기시 상세 다이얼로그 닫기
  const { tab } = useSideBarStore();
  const location = useLocation();
  const navigationType = useNavigationType();
  useEffect(() => {
    if (navigationType === 'POP') {
      if (open && !tab) {
        setAgent(null);
        handleClose();
        setQueries((params) => {
          params.delete('details');
          return params;
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key, navigationType]);

  // * 페이지 바뀔 때 상세 다이얼로그 닫기
  useEffect(() => {
    return () => {
      handleClose();
    };
  }, [handleClose]);

  // ? 디버그
  useEffect(() => {
    // console.log('erc8004Agents', erc8004Agents);
  }, [erc8004Agents]);

  return (
    <div className="relative pb-8">
      <AgentDetails open={open} onClose={handleDetailsClose} agent={agent} />
      <Erc8004Header>
        <div className="flex w-full flex-wrap items-start justify-between">
          <div className="flex flex-1">
            <div className="flex flex-1 flex-col items-start @4xl:flex-row @4xl:gap-3">
              <div className="flex w-full justify-between gap-4 @4xl:w-auto">
                <div className="hidden h-9 items-center @4xl:flex">
                  <Erc8004Group />
                </div>
                {/* 임시 타이틀 텍스트 */}
                <div className="flex h-9 items-center">
                  <h2 className="hidden text-xl font-medium">ERC-8004 AI Agents</h2>
                </div>
                {/* 모바일*/}
                <div className="flex items-center gap-2 @4xl:hidden">
                  <Erc8004Search className="text-xs" />
                  <MobileAgentsFilterButton />
                </div>
              </div>
            </div>
          </div>
          {/* 모바일 필터 드로워 버튼 */}
          <div className="hidden items-center gap-3 @4xl:flex @5xl:hidden">
            <Erc8004Search />
            <MobileAgentsFilterButton />
          </div>
          {/* 데스크탑 필터 */}
          <div className="hidden items-center gap-3 @5xl:flex">
            <Erc8004Search />
            <Erc8004Networks />
            <Erc8004Order />
          </div>
        </div>
        <MobileAgentsFilterDrawer />
      </Erc8004Header>
      <div className="px-4 py-8">
        <Freeze freeze={paused}>
          <CryptoGrid>
            {erc8004Agents?.map((erc8004Agent) => (
              <Erc8004AgentItem
                key={erc8004Agent.id}
                agent={erc8004Agent}
                orderBy={queries.orderBy}
                onClick={handleDetailsOpen}
              />
            ))}
            {(!erc8004Agents || isLoading) &&
              Array.from({ length: 40 }).map((_, i) => <Erc8004AgentSkeleton key={i} />)}
            {cursor && <div ref={observerTarget} className="relative bottom-300" />}
          </CryptoGrid>
        </Freeze>
        {paused && (
          <CryptoGrid>
            {Array.from({ length: erc8004Agents.length }).map((_, i) => (
              <Erc8004AgentSkeleton key={i} />
            ))}
          </CryptoGrid>
        )}
      </div>
    </div>
  );
}
