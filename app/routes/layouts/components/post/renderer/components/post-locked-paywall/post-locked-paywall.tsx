import { useEffect, useState } from 'react';

import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { useX402Payment } from '~/hooks/use-web3/use-x402-payment';
import type { LockedPaywall } from '~/lib/api/posts/types/post.types';
import { cn } from '~/lib/utils';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import type { RenderFilesById } from '../../types/post-renderer.types';
import PaywallConnecting from './components/paywall-connecting';
import PaywallOptions from './components/paywall-options';
import PaywallPreview from './components/paywall-preview';
import PaywallThumbnail from './components/paywall-thumbnail';

type LockedPaywallTab = 'preview' | 'options' | 'connecting';

interface Props {
  lockedPaywall: LockedPaywall;
  filesById: RenderFilesById;
  className?: string;
}

export function PostLockedPaywall({ lockedPaywall, filesById, className }: Props) {
  const { user } = useRootLoaderData();
  const toast = useToast();
  const [tab, setTab] = useState<LockedPaywallTab>('preview');

  // * 결제 함수
  const { setLoginOpen } = useSideBarStore();
  // const { addPaywallContentsByKey, addAllowedPaywallKey } = useFeedStore();
  const { status, connectWallet } = useX402Payment();
  const handlePayClick = async () => {
    if (!user) {
      setLoginOpen(true);
      return;
    }
    try {
      // nextTab.current = 'options';
      const isConnected = await connectWallet();
      if (!isConnected) {
        toast.add({
          title: 'No EVM wallet found',
          description: 'Please install an injected EVM wallet like MetaMask to proceed.',
          type: 'error',
        });
        return;
      }
      // nextTab.current = null;
      setTab('options');
    } catch (error) {
      console.error(error);
      return;
    }
  };

  // * 결제 취소
  const handleCancelClick = () => {
    setTab('preview');
  };

  const existThumbnail = Boolean(
    lockedPaywall.thumbnailFileId && filesById[lockedPaywall.thumbnailFileId],
  );

  // ? Debug
  useEffect(() => {
    console.log('status', status);
  }, [status]);

  return (
    <div
      className={cn(
        '@xl @container my-4 min-h-55 max-w-lg overflow-hidden rounded-xl border shadow-sm dark:shadow-none',
        className,
      )}
    >
      <SmoothFadeIn offsetX={16} offsetY={0} skipInitialAnimation replayKey={tab}>
        {tab === 'preview' &&
          (existThumbnail ? (
            <PaywallThumbnail
              lockedPaywall={lockedPaywall}
              thumbnail={filesById[lockedPaywall.thumbnailFileId]}
              onPayClick={handlePayClick}
            />
          ) : (
            <PaywallPreview lockedPaywall={lockedPaywall} onPayClick={handlePayClick} />
          ))}
        {tab === 'options' && (
          <PaywallOptions
            lockedPaywall={lockedPaywall}
            onCancel={handleCancelClick}
            existThumbnail={existThumbnail}
          />
        )}
        {tab === 'connecting' && <PaywallConnecting />}
      </SmoothFadeIn>
    </div>
  );
}
