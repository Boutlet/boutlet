/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useState } from 'react';
import { Blurhash } from 'react-blurhash';

import type { SafePost } from '~/common/types/data.types';
import ImageFullscreen from '~/components/dialogs/image-fullscreen';
import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import { Button } from '~/components/ui/button';
import LazyImage from '~/components/ui/lazy-image';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { useX402BoutletPayment } from '~/hooks/use-web3/use-x402-boutlet-payment';
import { findPost } from '~/lib/api/posts/post.api';
import type { LockedPaywallOption } from '~/lib/api/posts/types/post.types';
import { cn, debounce, toComma } from '~/lib/utils';
import type {
  PostI18nLocale,
  RenderFilesById,
  RenderLockedPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import PaywallPremiumPaywallPayment from '~/routes/pages/post/components/post-premium-paywall-payment';
import { useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

type PremiumPaywallTab = 'preview' | 'payment';

const THUMBNAIL_HEIGHT_CLASS_NAME = 'h-110 t:h-128';
const NO_THUMBNAIL_HEIGHT_CLASS_NAME = 'h-52 t:h-64';

interface Props {
  post: SafePost;
  filesById: RenderFilesById;
  lockedPaywallsByKey: RenderLockedPaywallsByKey;
  /** URL 다국어 경로 locale (있으면 쿠키 언어보다 우선) */
  locale?: PostI18nLocale | null;
  className?: string;
}

export default function PostDetailsPremiumPaywall({
  post,
  filesById,
  lockedPaywallsByKey,
  locale,
  className,
}: Props) {
  const { t, user } = useRootLoaderData();
  const [language] = useLanguage();
  const toast = useToast();
  const { setLoginOpen } = useSideBarStore();
  const { connectWallet, paymentPaywallContent } = useX402BoutletPayment();

  // 이미지 풀스크린
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenSrc, setFullscreenSrc] = useState<string | null>(null);
  const handleImageClick = ({ url }: { url: string }) => {
    setFullscreenSrc(url);
    setFullscreen(true);
  };

  const [tab, setTab] = useState<PremiumPaywallTab>('preview');
  const [paymentOption, setPaymentOption] = useState<LockedPaywallOption | null>(null);

  const lockedPaywall = Object.values(lockedPaywallsByKey).find(
    (paywall) => paywall.scope === 'POST',
  );

  if (!lockedPaywall) return null;

  const defaultPaymentOption = lockedPaywall.options.find((option) => option.isDefault);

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

  const handlePayClick = debounce(async () => {
    if (!user) {
      setLoginOpen(true);
      return;
    }

    if (!defaultPaymentOption) {
      toast.add({
        title: 'Invalid payment option',
        description: 'The default payment option is not available.',
        type: 'error',
      });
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
    } catch (error) {
      console.error(error);
      setTab('preview');
      return;
    }

    setPaymentOption(defaultPaymentOption);
    setTab('payment');

    let paidContent: Awaited<ReturnType<typeof paymentPaywallContent>>;
    try {
      paidContent = await paymentPaywallContent({
        postId: lockedPaywall.postId,
        key: lockedPaywall.key,
        option: defaultPaymentOption,
      });
    } catch (_) {
      setTab('preview');
      return;
    }

    // PREMIUM 본문은 결제 응답에 포함되지 않으므로, 접근 권한이 반영된 포스트
    // 상세를 다시 조회해 사이드바의 마스킹된 post를 교체한다.
    const refreshed = await findPost(lockedPaywall.postId);
    if (refreshed.ok === false || !refreshed.data.post) {
      console.error('Failed to refresh premium post after payment', refreshed.data);
      setTab('preview');
      return;
    }

    const refreshedData = refreshed.data;
    const store = useFeedStore.getState();
    store.addFilesById(paidContent.filesById);
    store.addFilesById(refreshedData.filesById as RenderFilesById);
    store.setCodeHtmlsById(refreshedData.codeHtmlsById ?? paidContent.codeHtmlsById);
    store.addCodeHtmlsByPostId({
      [lockedPaywall.postId]: refreshedData.codeHtmlsById ?? paidContent.codeHtmlsById,
    });
    store.setPaywallsByKey(refreshedData.paywallsByKey);
    store.setLockedPaywallsByKey(refreshedData.lockedPaywallsByKey ?? {});
    store.addPaywallsByPostId({
      [lockedPaywall.postId]: refreshedData.paywallsByKey,
    });
    store.addLockedPaywallsByPostId({
      [lockedPaywall.postId]: refreshedData.lockedPaywallsByKey ?? {},
    });
    store.setPost(refreshedData.post);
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
            <div
              className={cn(
                'flex flex-col',
                thumbnail ? THUMBNAIL_HEIGHT_CLASS_NAME : NO_THUMBNAIL_HEIGHT_CLASS_NAME,
              )}
            >
              {thumbnail?.url && (
                <div
                  className="h-48 w-full shrink-0 cursor-zoom-in overflow-hidden rounded-lg bg-accent t:h-76 @lg:mx-4 @lg:w-[calc(100%-2rem)] @xl:mx-5 @xl:w-[calc(100%-2.5rem)]"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    handleImageClick({ url: thumbnail?.url });
                  }}
                >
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
                </div>
              )}

              <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 @md:p-5">
                {title && (
                  <h1 className="line-clamp-2 shrink-0 text-xl font-semibold tracking-tight">
                    {title}
                  </h1>
                )}
                {previewText && (
                  <div className="min-h-0 flex-1">
                    <p
                      className={cn(
                        'line-clamp-4 max-h-20 overflow-hidden mask-[linear-gradient(to_bottom,black_55%,transparent_100%)] text-sm leading-5 text-foreground/70 [-webkit-mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)]',
                        { 'line-clamp-2': thumbnail?.url },
                      )}
                    >
                      {previewText}
                    </p>
                  </div>
                )}
                <Button
                  variant="primary"
                  size="lg"
                  className="h-10.5 w-full shrink-0 justify-between px-5.5"
                  onClick={handlePayClick}
                >
                  <span className="text-[15px]">
                    {t.sideBar.feed.paywall.payToUnlock}
                  </span>
                  {defaultPaymentOption && (
                    <span className="text-sm">
                      {toComma(defaultPaymentOption.priceDisplay)}{' '}
                      {defaultPaymentOption.tokenSymbol}
                    </span>
                  )}
                </Button>
              </div>
            </div>
          )}

          {tab === 'payment' && (
            <PaywallPremiumPaywallPayment
              option={paymentOption}
              className={cn(
                thumbnail ? THUMBNAIL_HEIGHT_CLASS_NAME : NO_THUMBNAIL_HEIGHT_CLASS_NAME,
                'rounded-xl border',
              )}
            />
          )}
        </SmoothFadeIn>

        <div className="space-y-2 px-4 pt-6 text-sm text-muted-foreground @md:px-5">
          <p>{t.sideBar.feed.paywall.premiumContentDescription1}</p>
          <p>{t.sideBar.feed.paywall.premiumContentDescription2}</p>
        </div>

        <div className="mx-4 mt-6 rounded-lg border border-warning-border bg-warning/40 p-4 text-warning-foreground @md:mx-5 dark:bg-warning/20">
          <p className="text-sm font-medium">{t.sideBar.feed.paywall.testPilot}</p>
          <p className="text-[13px]">{t.sideBar.feed.paywall.testPilotDescription}</p>
        </div>
      </div>

      {/* 이미지 풀스크린 */}
      <ImageFullscreen
        open={fullscreen}
        onOpenChange={setFullscreen}
        src={fullscreenSrc || ''}
      />
    </div>
  );
}
