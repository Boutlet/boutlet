export type MobileWalletId = 'metamask';
export const WALLET_RESUME_EVENT = 'boutlet:wallet-resume';
export const METAMASK_INSTALL_URL = 'https://metamask.io/download';
const links = {
  metamask: { native: 'metamask://wc', universal: 'https://metamask.app.link/wc' },
} as const;

function mobilePlatform(): 'ios' | 'android' | null {
  if (typeof navigator === 'undefined') return null;
  if (/android/i.test(navigator.userAgent)) return 'android';
  if (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
    return 'ios';
  return null;
}

export function isMobileWalletEnvironment(): boolean {
  return hasNativeWalletBridge() || mobilePlatform() !== null;
}

export function getMetaMaskInstallUrl(): string {
  switch (mobilePlatform()) {
    case 'ios':
      return 'https://apps.apple.com/app/id1438144202';
    case 'android':
      return 'https://play.google.com/store/apps/details?id=io.metamask';
    default:
      return METAMASK_INSTALL_URL;
  }
}

// Peer metadata selects supported handoff UX; signature ownership is still verified by the server.
export function isMetaMaskSession(peerName: unknown): boolean {
  return typeof peerName === 'string' && /metamask/i.test(peerName);
}

export function isWalletConnectUri(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 4096) return false;
  const match = /^wc:([a-f0-9]{64})@2\?([^#]+)$/i.exec(value);
  if (!match) return false;
  const query = new URLSearchParams(match[2]);
  for (const key of query.keys()) if (query.getAll(key).length !== 1) return false;
  return (
    query.getAll('symKey').length === 1 &&
    /^[a-f0-9]{64}$/i.test(query.get('symKey') ?? '') &&
    query.getAll('relay-protocol').length === 1 &&
    query.get('relay-protocol') === 'irn'
  );
}
export function hasNativeWalletBridge(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (
      window as Window & {
        ReactNativeWebView?: { postMessage?: unknown };
      }
    ).ReactNativeWebView?.postMessage === 'function'
  );
}
export function mobileWalletLink(
  wallet: MobileWalletId,
  native: boolean,
  uri?: string,
  request?: { id: number; topic: string },
): string {
  if (wallet !== 'metamask') throw new Error('Unsupported mobile wallet');
  const base = links[wallet][native ? 'native' : 'universal'];
  if (uri) {
    if (!isWalletConnectUri(uri)) throw new Error('Invalid WalletConnect URI');
    return `${base}?uri=${encodeURIComponent(uri)}`;
  }
  if (
    request &&
    Number.isSafeInteger(request.id) &&
    request.id >= 0 &&
    /^[a-f0-9]{64}$/i.test(request.topic)
  )
    return `${base}?requestId=${request.id}&sessionTopic=${request.topic}`;
  return base;
}
/** Must run synchronously from a click. Pairing never replaces the WebView document. */
export function openMobileWallet(
  wallet: MobileWalletId,
  uri?: string,
  request?: { id: number; topic: string },
) {
  const native = hasNativeWalletBridge();
  const url = mobileWalletLink(wallet, native, uri, request);
  if (native) {
    // The app's top-frame helper adds a private instance token. Calling the
    // raw bridge would let embedded frames spoof wallet handoffs on older Android WebViews.
    const handoff = (
      window as Window & { __BOUTLET_OPEN_WALLET__?: (url: string) => void }
    ).__BOUTLET_OPEN_WALLET__;
    if (typeof handoff !== 'function')
      throw new Error(
        'Wallet handoff is not ready. Update the Boutlet app and try again.',
      );
    handoff(url);
  } else {
    // A separate tab leaves the live relay, pending promise and browser session intact.
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export function walletReturnUrl(value?: string): string {
  const fallback = 'boutlet://wallet/callback';
  if (!value) return fallback;
  try {
    const url = new URL(value);
    return !['http:', 'https:', 'javascript:', 'data:', 'file:', 'intent:'].includes(
      url.protocol,
    ) &&
      /^[a-z][a-z0-9+.-]*:$/i.test(url.protocol) &&
      url.hostname === 'wallet' &&
      url.pathname === '/callback' &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.search &&
      !url.hash
      ? url.href
      : fallback;
  } catch {
    return fallback;
  }
}
