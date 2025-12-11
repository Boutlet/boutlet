import { useCallback, useEffect } from 'react';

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

  const stream = useSSE<SseHubData<any>>('/stream-messages/sub', sseCallback);
  const stream1 = useSSE<SseHubData<any>>('/stream-messages/sub1', sseCallback);
  const stream2 = useSSE<SseHubData<any>>('/stream-messages/sub2', sseCallback);
  const stream3 = useSSE<SseHubData<any>>('/stream-messages/sub3', sseCallback);
  const stream4 = useSSE<SseHubData<any>>('/stream-messages/sub4', sseCallback);

  useEffect(() => {
    console.log('stream readyState', stream.readyState);
  }, [stream.readyState]);
  useEffect(() => {
    console.log('stream1 readyState', stream1.readyState);
  }, [stream1.readyState]);
  useEffect(() => {
    console.log('stream2 readyState', stream2.readyState);
  }, [stream2.readyState]);
  useEffect(() => {
    console.log('stream3 readyState', stream3.readyState);
  }, [stream3.readyState]);
  useEffect(() => {
    console.log('stream4 readyState', stream4.readyState);
  }, [stream4.readyState]);

  return {};
}
