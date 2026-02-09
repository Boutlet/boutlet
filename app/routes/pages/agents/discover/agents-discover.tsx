import { useEffect, useState } from 'react';
import {
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';

import { AgentsDiscoverPageLoader } from '~/.server/controllers/agents/agents-discover.controller';
import { mergeMeta } from '~/lib/meta';
import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';

import CryptoGrid from '../../markets/crypto/components/grid/crypto-grid';
import Erc8004AgentItem from './components/erc8004-agent-item';
import Erc8004AgentSkeleton from './components/erc8004-agent-skeleton';

export const loader = AgentsDiscoverPageLoader;

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  const paramsToCheck = ['orderBy', 'keyword'];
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
  const [_cursor, setCursor] = useState<string | null>(null);

  // * 초기화
  useEffect(() => {
    if (promiseErc8004Agents instanceof Promise && erc8004Agents === null) {
      promiseErc8004Agents
        .then(({ items, cursor }) => {
          if (items) {
            setErc8004Agents(items);
            setCursor(cursor || null);
          }
        })
        .catch((error) => console.error(error));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promiseErc8004Agents]);

  // ? 디버그
  useEffect(() => {
    // console.log('erc8004Agents', erc8004Agents);
  }, [erc8004Agents]);

  return (
    <div className="relative pb-8">
      <div className="px-4 py-8">
        <h1 className="text-2xl font-bold">ERC-8004 AI Agents</h1>
        <CryptoGrid className="mt-5">
          {erc8004Agents?.map((erc8004Agent) => (
            <Erc8004AgentItem key={erc8004Agent.id} agent={erc8004Agent} />
          ))}
          {!erc8004Agents &&
            Array.from({ length: 30 }).map((_, i) => <Erc8004AgentSkeleton key={i} />)}
        </CryptoGrid>
      </div>
    </div>
  );
}
