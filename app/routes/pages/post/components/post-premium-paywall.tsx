/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useState } from 'react';
import { Blurhash } from 'react-blurhash';
import { useNavigate, useRevalidator } from 'react-router';

import ImageFullscreen from '~/components/dialogs/image-fullscreen';
import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import { Button } from '~/components/ui/button';
import LazyImage from '~/components/ui/lazy-image';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { useX402BoutletPayment } from '~/hooks/use-web3/use-x402-boutlet-payment';
import type { LockedPaywallOption } from '~/lib/api/posts/types/post.types';
import { cn, debounce, toComma } from '~/lib/utils';
import type { PostI18nLocale } from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import { useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import usePostContentData from '../hooks/use-post-content-data';
import PaywallPremiumPaywallPayment from './post-premium-paywall-payment';

type PremiumPaywallTab = 'preview' | 'payment';

const THUMBNAIL_HEIGHT_CLASS_NAME = 'h-110 t:h-128';
const NO_THUMBNAIL_HEIGHT_CLASS_NAME = 'h-52 t:h-64';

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
  const { connectWallet, paymentPaywallContent } = useX402BoutletPayment();
  const { post, filesById, lockedPaywallsByKey } = usePostContentData();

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

  // 테스트 토큰 받기 페이지로 이동
  const navigate = useNavigate();
  const handleTestTokenClick = () => {
    navigate('/faucets/t-usdc');
  };

  if (!post || !lockedPaywall) return null;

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

    // PREMIUM 포스트 본문은 paywall 응답에 포함되지 않는다. 마스킹된 상세
    // document는 route loader로 다시 가져오되, 결제 응답의 paywall/options는
    // 피드 캐시에 즉시 반영해 상세 페이지에서 돌아가도 가격 정보가 유지되게 한다.
    const store = useFeedStore.getState();
    store.setPost(null);
    store.addFilesById(paidContent.filesById);
    store.addCodeHtmlsById(paidContent.codeHtmlsById);
    store.addCodeHtmlsByPostId({
      [lockedPaywall.postId]: paidContent.codeHtmlsById,
    });
    store.setPaywallsByKey(paidContent.paywallsByKey);
    store.setLockedPaywallsByKey({});
    store.addPaywallsByPostId({
      [lockedPaywall.postId]: paidContent.paywallsByKey,
    });
    store.addLockedPaywallsByPostId({ [lockedPaywall.postId]: {} });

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

              <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 @lg:p-5">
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

        <div className="space-y-2 px-4 pt-6 text-sm text-muted-foreground @lg:px-5">
          <p>{t.sideBar.feed.paywall.premiumContentDescription1}</p>
          <p>{t.sideBar.feed.paywall.premiumContentDescription2}</p>
        </div>

        {/* 테스트 파일럿 안내 */}
        <div className="mx-4 mt-6 rounded-lg border border-warning-border bg-warning/40 p-4 text-warning-foreground @lg:mx-5 dark:bg-warning/20">
          <p className="text-sm font-medium">{t.sideBar.feed.paywall.testPilot}</p>
          <p className="text-[13px]">{t.sideBar.feed.paywall.testPilotDescription}</p>

          <div className="mt-2">
            <p className="text-[13px]">{t.sideBar.feed.paywall.getFreeTestTokens}</p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-2.5 dark:bg-background/85 dark:text-foreground/80 dark:hover:bg-background/70"
              onClick={handleTestTokenClick}
            >
              {t.sideBar.feed.paywall.getTestTokens}
            </Button>
          </div>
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
