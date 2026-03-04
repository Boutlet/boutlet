import { useEffect, useRef } from 'react';

import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';
import { AgentTool, useAgentStore } from '~/stores/use-agent-store';

import useQueries from '../use-queries';
// import { useSideBarStore } from '~/stores/use-side-bar-store';

export default function useAgent() {
  const store = useAgentStore();
  // const sideBarStore = useSideBarStore();

  // * 쿼리 파라미터 동기화
  const [queries, _setQueries] = useQueries<{ agent?: string; tool?: AgentTool }>();
  useEffect(() => {
    if (queries.tool) {
      store.setTool(queries.tool);
    } else {
      store.setTool(null);
    }
    if (!queries.agent) {
      store.setAgent(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queries.tool, queries.agent]);

  // * 에이전트 상세
  const { agent: initialAgent } = useDefaultLoaderData();
  const agentInitialized = useRef(false); // useEffect 반복 실행 방지
  useEffect(() => {
    if (initialAgent?.id && !agentInitialized.current) {
      store.setAgent(initialAgent);
    }
    agentInitialized.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAgent]);

  // ? Debug
  useEffect(() => {
    // console.log('store', store);
  }, [store]);

  return store;
}
