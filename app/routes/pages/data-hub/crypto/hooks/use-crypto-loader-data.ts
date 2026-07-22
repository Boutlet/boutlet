import { useLoaderData } from 'react-router';

/**
 * 리스트(`/markets/crypto`)와 상세(`/markets/crypto/:symbol`) 로더에서
 * 공통으로 노출하는 `t`, `availableResearchAssets` 등을 읽는다.
 */
export default function useCryptoLoaderData() {
  return useLoaderData() as {
    t: any;
    availableResearchAssets: string[];
  };
}
