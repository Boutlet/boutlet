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
import { acquireRecoveryActivity } from '~/lib/native/recovery-activity';
import { createExternalWalletController } from '~/lib/web3/external-wallet-controller';
import {
  getMetaMaskInstallUrl,
  isMetaMaskSession,
  isMobileWalletEnvironment,
  isWalletConnectUri,
  openMobileWallet,
  WALLET_RESUME_EVENT,
} from '~/lib/web3/mobile-wallet';

// SDK/provider state stays in Wagmi. This component owns only selection and handoff UI.
export function ExternalWalletProvider({ children }: { children: ReactNode }) {
  const config = useConfig();
  const connectors = useConnectors();
  const ui = useUiTranslation();
  const [installed, setInstalled] = useState<Connector[]>([]);
  const [mobileMode, setMobileMode] = useState(false);
  const [requestCount, setRequestCount] = useState(0);
  const [showRequest, setShowRequest] = useState(true);
  const pendingRequests = useRef(new Set<symbol>());
  const [handoffError, setHandoffError] = useState(false);
  const startingConnection = useRef<Promise<ExternalWalletConnection> | null>(null);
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
        defaultChoice: () =>
          isMobileWalletEnvironment()
            ? config.connectors.find((connector) => connector.id === 'walletConnect')
            : undefined,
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
            if (connector.id === 'walletConnect') {
              const provider = (await connector.getProvider()) as EthereumProvider;
              if (!isMetaMaskSession(provider.session?.peer?.metadata?.name)) {
                await disconnect(config, { connector });
                throw new Error('Connect with MetaMask to continue.');
              }
            }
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
  useEffect(
    () =>
      acquireRecoveryActivity(() => {
        const connection = controller.getSnapshot();
        return (
          connection.open ||
          connection.busy ||
          startingConnection.current !== null ||
          pendingRequests.current.size > 0
        );
      }),
    [controller],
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
  const ensureConnection = useCallback(() => {
    if (startingConnection.current) return startingConnection.current;
    setMobileMode(isMobileWalletEnvironment());
    setHandoffError(false);
    const task = (async () => {
      if (pendingRequests.current.size) throw new Error(ui('wallet.requestPending'));
      const existing = current();
      if (existing?.connector.id === 'walletConnect') {
        const provider = (await existing.connector.getProvider()) as EthereumProvider;
        if (
          current()?.connector.uid === existing.connector.uid &&
          !isMetaMaskSession(provider.session?.peer?.metadata?.name)
        ) {
          // Old Trust/other-wallet sessions must not receive a MetaMask handoff.
          await disconnect(config, { connector: existing.connector });
        }
      }
      return controller.ensureConnection();
    })().finally(() => {
      if (startingConnection.current === task) startingConnection.current = null;
    });
    startingConnection.current = task;
    return task;
  }, [config, controller, current, ui]);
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
  const beginWalletRequest = useCallback(
    (signal?: AbortSignal) => {
      const connection = current();
      if (connection?.connector.id !== 'walletConnect') return () => {};
      if (pendingRequests.current.size) throw new Error(ui('wallet.requestPending'));
      const token = Symbol('wallet-request');
      pendingRequests.current.add(token);
      setHandoffError(false);
      setShowRequest(!signal?.aborted);
      setRequestCount((count) => count + 1);
      request.current = null;
      // Keep the wallet request active until the connector responds.
      const dismiss = () => setShowRequest(false);
      signal?.addEventListener('abort', dismiss, { once: true });
      let disposed = false;
      let detach = () => {};
      // Attach before the SDK publishes the signing/transaction request. Use its actual request id.
      void connection.connector
        .getProvider()
        .then((provider: EthereumProvider) => {
          if (disposed) return;
          const client = provider?.signer?.client;
          if (!client) return;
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
        signal?.removeEventListener('abort', dismiss);
        detach();
        pendingRequests.current.delete(token);
        setRequestCount((count) => Math.max(0, count - 1));
      };
      stopRequests.current = cleanup;
      return cleanup;
    },
    [current, ui],
  );
  const actions = useMemo(
    () => ({ ensureConnection, beginWalletRequest }),
    [ensureConnection, beginWalletRequest],
  );
  const launch = (uri?: string) => {
    setHandoffError(false);
    try {
      openMobileWallet('metamask', uri, uri ? undefined : (request.current ?? undefined));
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
                  : mobileMode || state.uri
                    ? 'wallet.mobileConnectionDescription'
                    : 'wallet.browserConnectionDescription',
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
                <Button className="w-full" type="button" onClick={() => launch()}>
                  {ui('wallet.openWallet', {
                    wallet: 'MetaMask',
                  })}
                </Button>
                <p className="text-xs text-muted-foreground">
                  {ui('wallet.cancelInWallet')}
                </p>
              </>
            ) : mobileMode || state.uri ? (
              <>
                <Button
                  className="w-full"
                  type="button"
                  loading={!!walletConnect && state.busy && !state.uri}
                  disabled={!state.uri}
                  onClick={() => state.uri && launch(state.uri)}
                >
                  MetaMask
                </Button>
                {state.busy && !state.uri && (
                  <p role="status" className="text-sm text-muted-foreground">
                    {ui('wallet.preparingMobileConnection')}
                  </p>
                )}
                {!walletConnect && (
                  <p role="alert" className="text-sm text-muted-foreground">
                    {ui('wallet.mobileWalletNotConfigured')}
                  </p>
                )}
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
            <p className="text-sm text-muted-foreground">
              {ui('wallet.metaMaskInstallHint')}{' '}
              <a
                href={getMetaMaskInstallUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent-text font-medium underline underline-offset-4"
              >
                {ui('wallet.installMetaMask')}
              </a>
            </p>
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
