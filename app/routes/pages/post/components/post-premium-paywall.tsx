import { useState } from 'react';
import { Blurhash } from 'react-blurhash';
import { useRevalidator } from 'react-router';

import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import { Button } from '~/components/ui/button';
import LazyImage from '~/components/ui/lazy-image';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { useX402Payment } from '~/hooks/use-web3/use-x402-payment';
import type { LockedPaywallOption } from '~/lib/api/posts/types/post.types';
import { cn, debounce } from '~/lib/utils';
import PaywallOptions from '~/routes/layouts/components/post/renderer/components/post-locked-paywall/components/paywall-options';
import PaywallPayment from '~/routes/layouts/components/post/renderer/components/post-locked-paywall/components/paywall-payment';
import type { PostI18nLocale } from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import { useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import usePostContentData from '../hooks/use-post-content-data';

type PremiumPaywallTab = 'preview' | 'options' | 'payment';

const PAYWALL_HEIGHT_CLASS_NAME = 'h-110 t:h-128';

interface Props {
  /** URL 다국어 경로 locale (있으면 쿠키 언어보다 우선) */
  locale?: PostI18nLocale | null;
  className?: string;
}

export default function PostPremiumPaywall({ locale, className }: Props) {
  const { t, user } = useRootLoaderData();
  const [language] = useLanguage();
  const toast = useToast();
  const revalidator = useRevalidator();
  const { setLoginOpen } = useSideBarStore();
  const { connectWallet, paymentPaywallContent } = useX402Payment();
  const { post, filesById, lockedPaywallsByKey } = usePostContentData();

  const [tab, setTab] = useState<PremiumPaywallTab>('preview');
  const [paymentOption, setPaymentOption] = useState<LockedPaywallOption | null>(null);

  const lockedPaywall = Object.values(lockedPaywallsByKey).find(
    (paywall) => paywall.scope === 'POST',
  );

  if (!post || !lockedPaywall) return null;

  const effectiveLocale = locale ?? language;
  const title = post.i18n?.title?.[effectiveLocale] ?? post.title;
  const rawPreviewText =
    post.i18n?.previewText?.[effectiveLocale] ?? post.previewText ?? '';
  const previewText =
    title && rawPreviewText.startsWith(title)
      ? rawPreviewText.substring(title.length).trim()
      : rawPreviewText;

  const paywallThumbnail =
    lockedPaywall.thumbnailFileId && filesById[lockedPaywall.thumbnailFileId];
  const thumbnailRenderCache =
    post.thumbnailFile?.renderCache ?? paywallThumbnail?.renderCache;
  const thumbnail =
    thumbnailRenderCache?.imageVariants?.large ??
    thumbnailRenderCache?.imageVariants?.medium ??
    thumbnailRenderCache?.preview ??
    thumbnailRenderCache?.original;
  const thumbnailBlurhash = thumbnailRenderCache?.original?.blurhash;
  const hasThumbnail = Boolean(thumbnail?.url);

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
    }
  };

  const handlePayment = debounce(async (optionId: string) => {
    const option = lockedPaywall.options.find((item) => item.id === optionId);
    if (!option) {
      toast.add({
        title: 'Invalid payment option',
        description: 'The selected payment option is not valid.',
        type: 'error',
      });
      setTab('options');
      return;
    }

    setPaymentOption(option);
    setTab('payment');

    try {
      await paymentPaywallContent({
        postId: lockedPaywall.postId,
        key: lockedPaywall.key,
        option,
      });
    } catch (_) {
      setTab('options');
      return;
    }

    // PREMIUM 포스트 본문은 paywall 응답에 포함되지 않는다. 마스킹된 상세
    // 캐시를 제거한 뒤 route loader를 다시 실행해 전체 document를 가져온다.
    const store = useFeedStore.getState();
    store.setPost(null);
    store.setPaywallsByKey({});
    store.setLockedPaywallsByKey({});
    store.addPaywallsByPostId({ [lockedPaywall.postId]: {} });
    store.addLockedPaywallsByPostId({ [lockedPaywall.postId]: {} });
    store.addCodeHtmlsByPostId({ [lockedPaywall.postId]: {} });

    try {
      await revalidator.revalidate();
    } catch (_) {
      window.location.reload();
    }
  }, 300);

  return (
    <div className={cn('w-full', className)}>
      <div className="overflow-hidden">
        <SmoothFadeIn
          offsetX={16}
          offsetY={0}
          opacityDuration={0.15}
          filterDuration={0.22}
          moveDuration={0.35}
          skipInitialAnimation
          replayKey={tab}
        >
          {tab === 'preview' && (
            <div className={cn('flex flex-col', PAYWALL_HEIGHT_CLASS_NAME)}>
              <div className="h-52 w-full shrink-0 overflow-hidden bg-accent t:h-80">
                {thumbnail?.url ? (
                  <LazyImage
                    src={thumbnail.url}
                    alt={title ?? ''}
                    fallback={
                      thumbnailBlurhash ? (
                        <Blurhash
                          hash={thumbnailBlurhash}
                          width="100%"
                          height="100%"
                          punch={1}
                        />
                      ) : null
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-foreground/10" />
                )}
              </div>

              <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 @md:p-5">
                {title && (
                  <h1 className="line-clamp-2 shrink-0 text-xl font-semibold tracking-tight">
                    {title}
                  </h1>
                )}
                {previewText && (
                  <p className="line-clamp-3 flex-1 text-sm text-foreground/70">
                    {previewText}
                  </p>
                )}
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full shrink-0 text-[15px]"
                  onClick={handlePayClick}
                >
                  {t.sideBar.feed.paywall.payToUnlock}
                </Button>
              </div>
            </div>
          )}

          {tab === 'options' && (
            <PaywallOptions
              lockedPaywall={lockedPaywall}
              onCancel={() => setTab('preview')}
              onPay={handlePayment}
              existThumbnail={hasThumbnail}
              className={cn(PAYWALL_HEIGHT_CLASS_NAME, 'rounded-xl border')}
            />
          )}

          {tab === 'payment' && (
            <PaywallPayment
              option={paymentOption}
              className={cn(PAYWALL_HEIGHT_CLASS_NAME, 'rounded-xl border')}
            />
          )}
        </SmoothFadeIn>
      </div>
    </div>
  );
}
