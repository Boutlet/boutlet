import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { IoArrowBackOutline } from 'react-icons/io5';
import { Link, useNavigate, useRouteLoaderData } from 'react-router';

import { Button } from '~/components/ui/button';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import { resolveLocalizedPostTitle } from '../post/renderer/utils/post-document-i18n';
import PostMore from '../side-bar/feed/components/feed-posts/components/post-actions/post-more';
import PostChannel from './components/post-channel';

const HEADER_SLIDE_EASE: [number, number, number, number] = [0.25, 1, 0.5, 1];

export default function HeaderPost() {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const { postDetails } = useRouteLoaderData('routes/layouts/feed');
  const { post } = postDetails;
  const isDesktop = useDesktopQuery();

  const navigate = useNavigate();
  const handleBack = () => {
    if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };
  const headerTitle = post
    ? resolveLocalizedPostTitle({
        i18n: post.i18n,
        fallbackTitle: post.title,
        lang: language,
      })
    : null;

  const SCROLL_THRESHOLD = 4;
  const [scrolled, setScrolled] = useState(false);
  const [visible, setVisible] = useState(true);
  const lastScrollTopRef = useRef(0);
  const rootEl = useRootScrollStore((s) => s.rootEl);

  useEffect(() => {
    if (!rootEl) return;
    lastScrollTopRef.current = rootEl.scrollTop;

    const handleScroll = () => {
      const scrollTop = rootEl.scrollTop;
      const lastScrollTop = lastScrollTopRef.current;
      const delta = scrollTop - lastScrollTop;

      setScrolled((prev) => {
        if (scrollTop > SCROLL_THRESHOLD && !prev) return true;
        if (scrollTop <= SCROLL_THRESHOLD && prev) return false;
        return prev;
      });

      if (!isDesktop) {
        if (scrollTop <= SCROLL_THRESHOLD) {
          setVisible(true);
        } else if (delta > SCROLL_THRESHOLD) {
          setVisible(false);
        } else if (delta < -SCROLL_THRESHOLD) {
          setVisible(true);
        }
      }

      lastScrollTopRef.current = scrollTop;
    };
    handleScroll();
    rootEl.addEventListener('scroll', handleScroll, { passive: true });
    return () => rootEl.removeEventListener('scroll', handleScroll);
  }, [rootEl, post.id, isDesktop]);

  const headerVisible = isDesktop || visible;

  return (
    <header
      className={cn(
        'sticky top-0 right-0 left-0 z-100 h-(--header-m-h) overflow-hidden t:h-(--header-t-h) d:z-1 d:h-(--header-d-h)',
      )}
    >
      <motion.div
        animate={{ y: headerVisible ? '0%' : '-100%' }}
        transition={{ duration: 0.2, ease: HEADER_SLIDE_EASE }}
        className={cn(
          'relative mx-auto flex h-full max-w-8xl items-center justify-between gap-2 bg-transparent px-2 t:px-5',
          'border-b border-transparent bg-background-home transition-colors duration-200 d:border-none d:bg-transparent',
          { 'border-border': scrolled },
          { 'pointer-events-none': !headerVisible },
        )}
      >
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger>
              <Button
                variant="ghost"
                size="icon-fit"
                onClick={handleBack}
                className="text-foreground/40"
              >
                <IoArrowBackOutline />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t.words.back}</TooltipContent>
          </Tooltip>
        </div>
        {/* 가운데 */}
        {headerTitle ? (
          <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 overflow-hidden text-start">
            <PreviewCard>
              <PreviewCardTrigger
                render={(props) => (
                  <div {...props} className="min-w-0">
                    <h1 className="max-h-8.5 max-w-55 truncate text-xs tracking-tight text-muted-foreground d:max-w-110 d:text-[13px]">
                      {headerTitle}
                    </h1>
                  </div>
                )}
              />
              <PreviewCardContent className="w-full p-5 t:w-115">
                <h1 className="text-sm font-semibold">{headerTitle}</h1>
              </PreviewCardContent>
            </PreviewCard>
          </div>
        ) : null}
        {/* 우측 */}
        <div className="flex items-center gap-0.5">
          {post.channel && post.channel.status !== 'DELETED' && (
            <Link to={`/channels/${post.channel.slug}`}>
              <PostChannel
                post={post}
                side="bottom"
                variant="header"
                className="shrink-0"
              />
            </Link>
          )}
          <PostMore post={post} variant="header" iconClassName="size-4.5" />
        </div>
      </motion.div>
    </header>
  );
}
