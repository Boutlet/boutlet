import { useEffect, useState } from 'react';

import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { useX402Payment } from '~/hooks/use-web3/use-x402-payment';
import type {
  LockedPaywall,
  LockedPaywallOption,
} from '~/lib/api/posts/types/post.types';
import { cn, debounce } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import type { RenderFilesById } from '../../types/post-renderer.types';
import PaywallOptions from './components/paywall-options';
import PaywallPayment from './components/paywall-payment';
import PaywallPreview from './components/paywall-preview';
import PaywallThumbnail from './components/paywall-thumbnail';

type LockedPaywallTab = 'preview' | 'options' | 'payment';

interface Props {
  lockedPaywall: LockedPaywall;
  filesById: RenderFilesById;
  className?: string;
}

export function PostLockedPaywall({ lockedPaywall, filesById, className }: Props) {
  const { user } = useRootLoaderData();
  const toast = useToast();
  const [tab, setTab] = useState<LockedPaywallTab>('preview');

  // * 결제 옵션 화면으로
  const { setLoginOpen } = useSideBarStore();
  const { status, connectWallet, paymentPaywallContent } = useX402Payment();
  const handlePayClick = async () => {
    if (!user) {
      setLoginOpen(true);
      return;
    }
    try {
      const isConnected = await connectWallet();
      if (!isConnected) {
        toast.add({
          title: 'No EVM wallet found',
          description: 'Please install an injected EVM wallet like MetaMask to proceed.',
          type: 'error',
        });
        setTab('preview');
        return;
      }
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

  // * 결제 진행
  const store = useFeedStore();
  const [paymentOption, setPaymentOption] = useState<LockedPaywallOption | null>(null);
  const handlePayment = debounce(async (optionId: string) => {
    const option = lockedPaywall.options.find((opt) => opt.id === optionId);
    if (!option) {
      toast.add({
        title: 'Invalid payment option',
        description: 'The selected payment option is not valid.',
        type: 'error',
      });
      return setTab('options');
    }
    setPaymentOption(option);
    setTab('payment');
    paymentPaywallContent({
      postId: lockedPaywall.postId,
      key: lockedPaywall.key,
      option,
    })
      .then((data) => {
        store.addFilesById(data.filesById);
        store.addCodeHtmlsByPostId({ [lockedPaywall.postId]: data.codeHtmlsById });
        store.addPaywallsByPostId({ [lockedPaywall.postId]: data.paywallsByKey });
        if (store.post?.id === lockedPaywall.postId) {
          store.addCodeHtmlsById(data.codeHtmlsById);
          store.setPaywallsByKey(data.paywallsByKey);
        }
      })
      .catch(() => {
        setTab('options');
      });
  }, 300);

  const existThumbnail = Boolean(
    lockedPaywall.thumbnailFileId && filesById[lockedPaywall.thumbnailFileId],
  );

  // ? Debug
  useEffect(() => {
    // console.log('status', status);
  }, [status]);

  return (
    <div
      className={cn(
        '@xl @container my-4 min-h-55 max-w-lg overflow-hidden rounded-xl border shadow-sm dark:shadow-none',
        className,
      )}
    >
      <SmoothFadeIn
        offsetX={16}
        offsetY={0}
        opacityDuration={0.15}
        filterDuration={0.22}
        moveDuration={0.35}
        skipInitialAnimation
        replayKey={tab}
      >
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
            onPay={handlePayment}
            existThumbnail={existThumbnail}
          />
        )}
        {/* {tab === 'connecting' && (
          <PaywallConnecting className={existThumbnail ? 'h-72' : 'h-55'} />
        )} */}
        {tab === 'payment' && (
          <PaywallPayment
            option={paymentOption}
            className={existThumbnail ? 'h-72' : 'h-55'}
          />
        )}
      </SmoothFadeIn>
    </div>
  );
}
