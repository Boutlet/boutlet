import { type Connector, createConfig, type CreateConnectorFn, http } from 'wagmi';
import { base, giwaSepolia, mainnet } from 'wagmi/chains';
import { injected, metaMask } from 'wagmi/connectors';

// 가장 무난한 구성: "MetaMask 전용" + "Injected(기타 지갑 포함)" 둘 다 제공
export const wagmiConfig = createConfig({
  chains: [mainnet, base, giwaSepolia],
  transports: {
    [mainnet.id]: http('https://ethereum-public.nodies.app'),
    [base.id]: http('https://mainnet.base.org'),
    [giwaSepolia.id]: http('https://sepolia-rpc.giwa.io'),
    // [baseSepolia.id]: http('https://sepolia.base.org'),
  },
  connectors: [
    // MetaMask 전용 커넥터 (EIP-6963 MetaMask provider를 우선적으로 잡는 동작이 문서에 언급됨)
    metaMask(),
    // 범용 injected (EIP-6963 기반 멀티 지갑 환경에서 충돌 감소)
    injected({
      // MetaMask 등 injected 지갑은 "진짜 disconnect"를 지원하지 않는 경우가 많아서 기본 shimDisconnect 사용이 일반적
      // 필요하면 false로 꺼서 스토리지 기반 disconnect 흉내를 끌 수 있음
      // shimDisconnect: true,
    }),
  ],
});

export const checkConnectors = (connectors: readonly Connector<CreateConnectorFn>[]) => {
  let uninstalled = true;
  for (const connector of connectors) {
    if (connector.id === 'injected') {
      uninstalled = false;
      break;
    }
    if (connector.id === 'metaMaskSDK') {
      uninstalled = false;
      break;
    }
    if (connector.id === 'app.phantom') {
      uninstalled = false;
      break;
    }
  }
  return uninstalled;
};
