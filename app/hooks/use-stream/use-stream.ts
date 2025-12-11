import { useCallback } from 'react';

import type { SseHubData } from '~/common/types';
import { useSSE } from '~/hooks/use-sse';
// import { useStreamStore } from '~/stores/use-stream-store';

export default function useStream() {
  // * 데이터 및 초기화
  // const store = useStreamStore();

  // * SSE 연결
  const sseCallback = useCallback(({ data }: { data: SseHubData<any> }) => {
    console.log('data', data);
    switch (data.topic) {
      case 'crypto-research': {
        // store.handleAddCryptoResearch(data.data);
        break;
      }
      default:
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useSSE<SseHubData<any>>('/stream/sub', sseCallback);

  return {};
}
