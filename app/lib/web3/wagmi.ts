import { createConfig, http } from 'wagmi';
import { base, giwaSepolia, mainnet } from 'wagmi/chains';
import { injected, walletConnect } from 'wagmi/connectors';

import { walletReturnUrl } from './mobile-wallet';

const projectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID?.trim();
export const wagmiConfig = createConfig({
  ssr: true,
  chains: [mainnet, base, giwaSepolia],
  transports: {
    [mainnet.id]: http('https://ethereum-public.nodies.app'),
    [base.id]: http('https://mainnet.base.org'),
    [giwaSepolia.id]: http('https://sepolia-rpc.giwa.io'),
  },
  connectors: [
    injected({ target: 'metaMask' }),
    injected(),
    ...(projectId
      ? [
          (connectorConfig) => {
            const connector = walletConnect({
              projectId,
              showQrModal: false,
              customStoragePrefix: 'boutlet',
              isNewChainsStale: false,
              metadata: {
                name: 'Boutlet',
                description: 'Boutlet community',
                url: 'https://www.boutlet.io',
                icons: ['https://www.boutlet.io/favicon.ico'],
                // Only the app session advertises a native return link. Browser sessions stay in their browser.
                ...(typeof window !== 'undefined' &&
                (window as Window & { ReactNativeWebView?: unknown }).ReactNativeWebView
                  ? {
                      redirect: {
                        native: walletReturnUrl(
                          import.meta.env.VITE_BOUTLET_WALLET_RETURN_URL,
                        ),
                      },
                    }
                  : {}),
              },
            })(connectorConfig);
            const setup = connector.setup;
            return {
              ...connector,
              setup() {
                // Never load the browser WalletConnect SDK during SSR.
                if (typeof window === 'undefined') return;
                return setup?.call(this);
              },
            };
          },
        ]
      : []),
  ],
});
