import { memo, useMemo, useState } from 'react';

import { Language } from '~/common/config';
import FillStar from '~/components/motion/icons/fill-star';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { LinkIconProject } from '~/components/ui/link-icon';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import { useLanguage } from '~/hooks/use-language';
import { cn } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';

interface Props {
  t: ReturnType<typeof useCryptoLoaderData>['t'];
  crypto: CryptoAsset;
  isBookmarked: boolean;
  toggleBookmark: (
    base: string,
    setter: (value: React.SetStateAction<boolean>) => void,
  ) => void;
}

export default memo(function CryptoInfo({
  t,
  crypto,
  isBookmarked,
  toggleBookmark,
}: Props) {
  const [language] = useLanguage();
  const name =
    language === 'en'
      ? crypto.name || 'Unknown'
      : language === 'ko'
        ? crypto.nameI18n?.ko || crypto.name || 'Unknown'
        : crypto.nameI18n?.ja || crypto.name || 'Unknown';
  const [isFilled, setIsFilled] = useState(isBookmarked);
  const toggleIsFilled = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setIsFilled((prev) => !prev);
    toggleBookmark(crypto.symbol, setIsFilled);
  };
  const links = useMemo(() => {
    if (language === 'en') return crypto.links;
    return crypto.links.filter((link) => link.name !== 'reddit');
  }, [crypto.links, language]);

  return (
    <div className="px-4 @md:px-0">
      {/* 상단 로고, 이름, 심볼, 북마크, 링크 */}
      <div className="flex items-center gap-3 @2xl:gap-4">
        {crypto.logoSvg ? (
          <SvgRenderer
            svg={crypto.logoSvg}
            className="size-12 shrink-0 overflow-hidden rounded-full @2xl:size-15 [&>svg]:h-full! [&>svg]:w-full!"
          />
        ) : (
          <Avatar
            src={crypto.logo.large}
            fallback={crypto.symbol.substring(0, 2)}
            className="size-12! shrink-0 @2xl:size-15!"
          />
        )}
        <div className="overflow-hidden">
          {/* 이름, 심볼, 북마크 */}
          <div className="mb-1 flex shrink items-center gap-2 truncate">
            <h1
              className={cn('truncate text-lg font-semibold @2xl:text-xl', {
                'tracking-tight':
                  language === Language.KO
                    ? name.length > 8 && name.length < 12
                    : name.length > 10 && name.length < 14,
                'tracking-tighter':
                  language === Language.KO ? name.length >= 12 : name.length >= 14,
              })}
            >
              {name}
            </h1>
            <p className="text-base font-medium text-muted-foreground/80">
              {crypto.symbol}
            </p>
            <Tooltip>
              <TooltipTrigger>
                <Button
                  variant="ghost"
                  size="icon-sm-fit"
                  className=""
                  onClick={toggleIsFilled}
                >
                  <FillStar
                    className={cn(
                      'text-accent-foreground/20 dark:text-accent-foreground/40',
                      {
                        'text-yellow-400/85! dark:text-yellow-500/90!': isFilled,
                      },
                    )}
                    isFilled={isFilled}
                  />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">{t.links.bookmark}</TooltipContent>
            </Tooltip>
          </div>
          {/* 링크 */}
          <div className="-ml-1.5 flex gap-0.5">
            <TooltipProvider delay={100}>
              {links.map((link) => (
                <Tooltip key={link.name}>
                  <TooltipTrigger>
                    <LinkIconProject
                      linkName={link.name}
                      size="icon-fit"
                      href={link.link}
                      className="text-muted-foreground"
                    />
                  </TooltipTrigger>
                  <TooltipContent side="bottom">{t.links[link.name]}</TooltipContent>
                </Tooltip>
              ))}
            </TooltipProvider>
          </div>
        </div>
      </div>
    </div>
  );
});
