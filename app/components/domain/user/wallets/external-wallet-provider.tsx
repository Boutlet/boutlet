import type EthereumProvider from '@walletconnect/ethereum-provider';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { type Connector, useConfig, useConnectors } from 'wagmi';
import { connect, disconnect, getConnection } from 'wagmi/actions';

import { Button } from '~/components/ui/primitives/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/primitives/dialog';
import {
  type ExternalWalletConnection,
  ExternalWalletContext,
} from '~/hooks/use-web3/use-external-wallet';
import { useUiTranslation } from '~/lib/i18n';
import { createExternalWalletController } from '~/lib/web3/external-wallet-controller';
import {
  isWalletConnectUri,
  type MobileWalletId,
  openMobileWallet,
  WALLET_RESUME_EVENT,
} from '~/lib/web3/mobile-wallet';

// SDK/provider state stays in Wagmi. This component owns only selection and handoff UI.
export function ExternalWalletProvider({ children }: { children: ReactNode }) {
  const config = useConfig();
  const connectors = useConnectors();
  const ui = useUiTranslation();
  const [installed, setInstalled] = useState<Connector[]>([]);
  const [wallet, setWallet] = useState<MobileWalletId>('metamask');
  const [requestCount, setRequestCount] = useState(0);
  const [showRequest, setShowRequest] = useState(true);
  const pendingRequests = useRef(new Set<symbol>());
  const [handoffError, setHandoffError] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const request = useRef<{ id: number; topic: string } | null>(null);
  const stopRequests = useRef<() => void>(() => {});
  const current = useCallback((): ExternalWalletConnection | null => {
    const connection = getConnection(config);
    return connection.status === 'connected' && connection.address && connection.connector
      ? { address: connection.address, connector: connection.connector }
      : null;
  }, [config]);
  const controller = useMemo(
    () =>
      createExternalWalletController<ExternalWalletConnection, Connector>({
        current,
        async connect(connector, displayUri) {
          const onMessage = (event: { type: string; data?: unknown }) => {
            if (event.type === 'display_uri' && isWalletConnectUri(event.data))
              displayUri(event.data);
          };
          connector.emitter.on('message', onMessage);
          try {
            await connect(config, { connector });
            const connection = current();
            if (!connection || connection.connector.uid !== connector.uid)
              throw new Error('Wallet connection changed');
            return connection;
          } finally {
            connector.emitter.off('message', onMessage);
          }
        },
        async disconnect(connector) {
          await disconnect(config, { connector }).catch(() => {});
        },
      }),
    [config, current],
  );
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );
  const walletConnect = connectors.find((item) => item.id === 'walletConnect');
  useEffect(
    () => () => {
      controller.cancel();
      stopRequests.current();
    },
    [controller],
  );
  useEffect(() => {
    let active = true;
    void Promise.all(
      connectors
        .filter((item) => item.type === 'injected')
        .map(async (connector) => {
          try {
            return (await connector.getProvider()) ? connector : null;
          } catch {
            return null;
          }
        }),
    ).then((found) => {
      if (!active) return;
      const ids = new Set<string>();
      setInstalled(
        found
          .filter((item): item is Connector => !!item)
          .filter((item) => {
            // A discovered MetaMask and the targeted fallback refer to the same wallet.
            const id = ['io.metamask', 'metaMask'].includes(item.id)
              ? 'metamask'
              : item.id;
            if (ids.has(id)) return false;
            ids.add(id);
            return true;
          }),
      );
    });
    return () => {
      active = false;
    };
  }, [connectors]);
  useEffect(() => {
    try {
      const selected = localStorage.getItem('boutlet:mobile-wallet');
      if (selected === 'metamask' || selected === 'trust') setWallet(selected);
    } catch {
      /* Restricted storage must not stop page rendering. */
    }
  }, []);
  useEffect(() => {
    let active = true;
    setQr(null);
    if (state.uri)
      void import('qrcode')
        .then((module) =>
          module.toDataURL(state.uri!, {
            width: 320,
            margin: 2,
            errorCorrectionLevel: 'M',
          }),
        )
        .then((data) => {
          if (active) setQr(data);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [state.uri]);
  useEffect(() => {
    const resume = (event?: Event) => {
      const reason = (event as CustomEvent | undefined)?.detail?.reason;
      if (reason === 'open-failed') {
        setHandoffError(true);
        return;
      }
      if (document.visibilityState !== 'visible') return;
      const connection = current();
      if (!connection || connection.connector.id !== 'walletConnect') return;
      // Foreground is a hint to refresh identity, never approval or transaction replay.
      void Promise.all([
        connection.connector.getAccounts(),
        connection.connector.getChainId(),
      ])
        .then(([accounts, chainId]) => {
          if (current()?.connector.uid === connection.connector.uid && accounts.length)
            connection.connector.emitter.emit('change', { accounts, chainId });
        })
        .catch(() => {});
    };
    window.addEventListener(WALLET_RESUME_EVENT, resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      window.removeEventListener(WALLET_RESUME_EVENT, resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [current]);
  const beginWalletRequest = useCallback(() => {
    const connection = current();
    if (connection?.connector.id !== 'walletConnect') return () => {};
    if (pendingRequests.current.size) throw new Error(ui('wallet.requestPending'));
    const token = Symbol('wallet-request');
    pendingRequests.current.add(token);
    setHandoffError(false);
    setShowRequest(true);
    setRequestCount((count) => count + 1);
    request.current = null;
    let disposed = false;
    let detach = () => {};
    // Attach before the SDK publishes the signing/transaction request. Use its actual request id.
    void connection.connector
      .getProvider()
      .then((provider: EthereumProvider) => {
        if (disposed) return;
        const client = provider?.signer?.client;
        if (!client) return;
        // Cosmetic selection only: the actual signer remains the connected provider.
        const peerName = provider.session?.peer?.metadata?.name?.toLowerCase() ?? '';
        if (peerName.includes('trust')) setWallet('trust');
        else if (peerName.includes('metamask')) setWallet('metamask');
        const sent = (event: { id: number; topic: string }) => {
          if (event.topic === provider.session?.topic)
            request.current = { id: event.id, topic: event.topic };
        };
        client.on('session_request_sent', sent);
        detach = () => client.off('session_request_sent', sent);
      })
      .catch(() => {});
    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      detach();
      pendingRequests.current.delete(token);
      setRequestCount((count) => Math.max(0, count - 1));
    };
    stopRequests.current = cleanup;
    return cleanup;
  }, [current, ui]);
  const actions = useMemo(
    () => ({ ensureConnection: controller.ensureConnection, beginWalletRequest }),
    [controller, beginWalletRequest],
  );
  const launch = (selected: MobileWalletId, uri?: string) => {
    setWallet(selected);
    setHandoffError(false);
    try {
      localStorage.setItem('boutlet:mobile-wallet', selected);
    } catch {
      /* optional */
    }
    try {
      openMobileWallet(selected, uri, uri ? undefined : (request.current ?? undefined));
    } catch {
      setHandoffError(true);
    }
  };
  const requestOpen = requestCount > 0 && showRequest;
  return (
    <ExternalWalletContext.Provider value={actions}>
      {children}
      <Dialog
        open={state.open || requestOpen}
        onOpenChange={(next) => {
          if (!next) {
            if (requestOpen) setShowRequest(false);
            else controller.cancel();
          }
        }}
      >
        <DialogContent size="sm" showCloseButton>
          <DialogHeader>
            <DialogTitle>
              {ui(requestOpen ? 'wallet.confirmInWallet' : 'wallet.chooseWallet')}
            </DialogTitle>
            <DialogDescription>
              {ui(
                requestOpen
                  ? 'wallet.returnAfterApproval'
                  : 'wallet.mobileConnectionDescription',
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-3">
            {state.error && (
              <p role="alert" className="text-sm text-danger-text">
                {ui(state.busy ? 'wallet.requestPending' : 'wallet.connectFailed')}
              </p>
            )}
            {handoffError && (
              <p role="alert" className="text-sm text-danger-text">
                {ui('wallet.openWalletFailed')}
              </p>
            )}
            {requestOpen ? (
              <>
                <p role="status" className="text-sm">
                  {ui('wallet.waitingForWallet')}
                </p>
                <Button type="button" onClick={() => launch(wallet)}>
                  {ui('wallet.openWallet', {
                    wallet: wallet === 'metamask' ? 'MetaMask' : 'Trust Wallet',
                  })}
                </Button>
                <p className="text-xs text-muted-foreground">
                  {ui('wallet.cancelInWallet')}
                </p>
              </>
            ) : state.uri ? (
              <>
                {qr && (
                  <img
                    src={qr}
                    alt={ui('wallet.pairingQr')}
                    width={320}
                    height={320}
                    className="mx-auto max-w-full rounded-lg"
                  />
                )}
                <p className="text-sm">{ui('wallet.scanOrOpenWallet')}</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" onClick={() => launch('metamask', state.uri!)}>
                    MetaMask
                  </Button>
                  <Button
                    type="button"
                    appearance="outline"
                    tone="neutral"
                    onClick={() => launch('trust', state.uri!)}
                  >
                    Trust Wallet
                  </Button>
                </div>
              </>
            ) : (
              <>
                {installed.map((connector) => (
                  <Button
                    className="w-full"
                    key={connector.uid}
                    type="button"
                    appearance="outline"
                    tone="neutral"
                    disabled={state.busy}
                    onClick={() => {
                      // A failed attempt creates a fresh promise for the original consumer only after retry there.
                      void controller.choose(connector);
                    }}
                  >
                    {connector.name}
                  </Button>
                ))}
                {walletConnect ? (
                  <Button
                    className="w-full"
                    type="button"
                    disabled={state.busy}
                    onClick={() => void controller.choose(walletConnect)}
                  >
                    {ui(state.busy ? 'wallet.connecting' : 'wallet.mobileWalletConnect')}
                  </Button>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {ui('wallet.mobileWalletNotConfigured')}
                  </p>
                )}
              </>
            )}
          </DialogBody>
          {requestOpen && (
            <DialogFooter>
              <Button
                type="button"
                appearance="outline"
                tone="neutral"
                onClick={() => setShowRequest(false)}
              >
                {ui('wallet.continueBrowsing')}
              </Button>
            </DialogFooter>
          )}
          {!requestOpen && (
            <DialogFooter>
              <Button
                type="button"
                appearance="outline"
                tone="neutral"
                onClick={controller.cancel}
              >
                {ui('profile.cancel_19b2d')}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
      {requestCount > 0 && !showRequest && (
        <Button
          type="button"
          className="fixed right-4 bottom-24 z-50"
          onClick={() => setShowRequest(true)}
        >
          {ui('wallet.confirmInWallet')}
        </Button>
      )}
    </ExternalWalletContext.Provider>
  );
}
