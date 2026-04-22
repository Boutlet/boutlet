// import { memo, useCallback, useMemo, useState } from 'react';

// import type { CommonJson, CryptoJson } from '~/.server/locales/types';
// import { Currency, Language } from '~/common/config';
// import { Exchange } from '~/common/constants';
// import FillStar from '~/components/motion/icons/fill-star';
// import { Avatar } from '~/components/ui/avatar';
// import { Button } from '~/components/ui/button';
// import { SvgRenderer } from '~/components/ui/svg-renderer';
// import { useCurrency } from '~/hooks/use-currency';
// import { useLanguage } from '~/hooks/use-language';
// import type { TickerStore } from '~/hooks/use-tickers/types/types';
// import { getPriceScale } from '~/lib/price-scale';
// import { cn } from '~/lib/utils';

// import type { ClientAssetStat } from '../../../types/crypto';
// import useCryptoLoaderData from '../../hooks/use-crypto-loader-data';
// import MainTicker from './main-ticker';
// import SideTicker from './side-ticker';

// interface CryptoItemProps {
//   assetStat: ClientAssetStat;
//   onClick?: (assetStat: ClientAssetStat) => void;
//   className?: string;
//   exchanges: Exchange[];
//   getTickers: (exchange: Exchange) => TickerStore;
//   isBookmarked?: boolean;
//   toggleBookmark: (
//     base: string,
//     setter: (value: React.SetStateAction<boolean>) => void,
//   ) => void;
// }

// export default function CryptoItem({
//   assetStat,
//   onClick,
//   className,
//   exchanges,
//   getTickers,
//   isBookmarked = false,
//   toggleBookmark,
// }: CryptoItemProps) {
//   const { t } = useCryptoLoaderData();
//   const [language] = useLanguage();
//   const [currency] = useCurrency();
//   const tickerStores = exchanges
//     .map((e) => getTickers(e))
//     .filter(
//       (store) =>
//         store[`${assetStat.asset.symbol}-USD`] ||
//         store[`${assetStat.asset.symbol}-KRW`] ||
//         store[`${assetStat.asset.symbol}-JPY`] ||
//         store[`${assetStat.asset.symbol}-USDT`] ||
//         store[`${assetStat.asset.symbol}-USDC`],
//     );
//   const selectTicker = useCallback(
//     (store: TickerStore | undefined, symbol: string, currency: Currency) => {
//       if (!store) return undefined;
//       const exchange = Object.values(store)[0]?.exchange;
//       if (currency === 'USD') {
//         // 통화 USD일 때 우선순위
//         switch (exchange) {
//           case Exchange.COINBASE:
//           case Exchange.KRAKEN:
//             return (
//               store[`${symbol}-USD`] ??
//               store[`${symbol}-USDC`] ??
//               store[`${symbol}-USDT`] ??
//               store[`${symbol}-KRW`] ??
//               store[`${symbol}-JPY`]
//             );
//           case Exchange.UPBIT:
//           case Exchange.BITHUMB:
//             return (
//               store[`${symbol}-KRW`] ??
//               store[`${symbol}-USDT`] ??
//               store[`${symbol}-USDC`] ??
//               store[`${symbol}-USD`] ??
//               store[`${symbol}-JPY`]
//             );
//           default:
//             return (
//               store[`${symbol}-USD`] ??
//               store[`${symbol}-USDT`] ??
//               store[`${symbol}-USDC`] ??
//               store[`${symbol}-KRW`] ??
//               store[`${symbol}-JPY`]
//             );
//         }
//       } else if (currency === 'KRW') {
//         // 통화 KRW일 때 우선순위
//         switch (exchange) {
//           case Exchange.COINBASE:
//           case Exchange.KRAKEN:
//             return (
//               store[`${symbol}-KRW`] ??
//               store[`${symbol}-USD`] ??
//               store[`${symbol}-USDC`] ??
//               store[`${symbol}-USDT`] ??
//               store[`${symbol}-JPY`]
//             );
//           case Exchange.BITBANK:
//           case Exchange.COINCHECK:
//             return (
//               store[`${symbol}-JPY`] ??
//               store[`${symbol}-DAI`] ??
//               store[`${symbol}-USDC`] ??
//               store[`${symbol}-USDT`] ??
//               store[`${symbol}-USD`] ??
//               store[`${symbol}-KRW`]
//             );
//           default:
//             return (
//               store[`${symbol}-KRW`] ??
//               store[`${symbol}-USDT`] ??
//               store[`${symbol}-USDC`] ??
//               store[`${symbol}-USD`] ??
//               store[`${symbol}-JPY`]
//             );
//         }
//       } else {
//         // 통화 JPY일 때 우선순위
//         switch (exchange) {
//           case Exchange.BITBANK:
//           case Exchange.COINCHECK:
//             return (
//               store[`${symbol}-JPY`] ??
//               store[`${symbol}-DAI`] ??
//               store[`${symbol}-USDC`] ??
//               store[`${symbol}-USDT`] ??
//               store[`${symbol}-USD`] ??
//               store[`${symbol}-KRW`]
//             );
//           case Exchange.COINBASE:
//           case Exchange.KRAKEN:
//             return (
//               store[`${symbol}-USD`] ??
//               store[`${symbol}-USDC`] ??
//               store[`${symbol}-USDT`] ??
//               store[`${symbol}-JPY`] ??
//               store[`${symbol}-KRW`]
//             );
//           case Exchange.UPBIT:
//           case Exchange.BITHUMB:
//             return (
//               store[`${symbol}-KRW`] ??
//               store[`${symbol}-USDT`] ??
//               store[`${symbol}-USDC`] ??
//               store[`${symbol}-USD`] ??
//               store[`${symbol}-JPY`]
//             );
//           default:
//             return (
//               store[`${symbol}-JPY`] ??
//               store[`${symbol}-USDT`] ??
//               store[`${symbol}-USDC`] ??
//               store[`${symbol}-USD`] ??
//               store[`${symbol}-KRW`]
//             );
//         }
//       }
//     },
//     [],
//   );
//   const fst = selectTicker(tickerStores[0], assetStat.asset.symbol, currency);
//   const snd = selectTicker(tickerStores[1], assetStat.asset.symbol, currency);
//   const thd = selectTicker(tickerStores[2], assetStat.asset.symbol, currency);
//   const frt = selectTicker(tickerStores[3], assetStat.asset.symbol, currency);
//   const priceScale = useMemo(() => {
//     if (fst?.base && fst?.quote) {
//       return getPriceScale(fst.base, fst.quote, assetStat?.priceScale ?? 100);
//     } else {
//       return assetStat?.priceScale ?? 100;
//     }
//   }, [fst, assetStat]);
//   const [isFilled, setIsFilled] = useState(isBookmarked);
//   const toggleIsFilled = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
//     e.stopPropagation();
//     setIsFilled((prev) => !prev);
//     toggleBookmark(assetStat.asset.symbol, setIsFilled);
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, []);

//   return (
//     <CryptoItemContent
//       t={t}
//       assetStat={assetStat}
//       onClick={onClick}
//       className={className}
//       language={language}
//       currency={currency}
//       priceScale={priceScale}
//       isFilled={isFilled}
//       toggleIsFilled={toggleIsFilled}
//       fstExchange={fst?.exchange}
//       fstBase={fst?.base}
//       fstQuote={fst?.quote}
//       fstDiff={(fst?.lastPrice ?? 0) - (fst?.prevPrice ?? fst?.lastPrice ?? 0)}
//       fstLastPrice={fst?.lastPrice}
//       fstLastPriceChange={fst?.lastPriceChange}
//       fstLastPriceChangePercent={fst?.lastPriceChangePercent}
//       fstVolume24h={fst?.volume24h}
//       sndExchange={snd?.exchange}
//       sndBase={snd?.base}
//       sndQuote={snd?.quote}
//       sndDiff={(snd?.lastPrice ?? 0) - (snd?.prevPrice ?? snd?.lastPrice ?? 0)}
//       sndLastPrice={snd?.lastPrice}
//       sndLastPriceChange={snd?.lastPriceChange}
//       sndLastPriceChangePercent={snd?.lastPriceChangePercent}
//       sndVolume24h={snd?.volume24h}
//       thdExchange={thd?.exchange}
//       thdBase={thd?.base}
//       thdQuote={thd?.quote}
//       thdDiff={(thd?.lastPrice ?? 0) - (thd?.prevPrice ?? thd?.lastPrice ?? 0)}
//       thdLastPrice={thd?.lastPrice}
//       thdLastPriceChange={thd?.lastPriceChange}
//       thdLastPriceChangePercent={thd?.lastPriceChangePercent}
//       thdVolume24h={thd?.volume24h}
//       frtExchange={frt?.exchange}
//       frtBase={frt?.base}
//       frtQuote={frt?.quote}
//       frtDiff={(frt?.lastPrice ?? 0) - (frt?.prevPrice ?? frt?.lastPrice ?? 0)}
//       frtLastPrice={frt?.lastPrice}
//       frtLastPriceChange={frt?.lastPriceChange}
//       frtLastPriceChangePercent={frt?.lastPriceChangePercent}
//       frtVolume24h={frt?.volume24h}
//     />
//   );
// }

// interface CryptoItemContentProps {
//   t: CommonJson & CryptoJson;
//   assetStat: ClientAssetStat;
//   onClick?: (assetStat: ClientAssetStat) => void;
//   className?: string;
//   language: Language;
//   currency: Currency;
//   priceScale: number;
//   isFilled?: boolean;
//   toggleIsFilled?: (e: React.MouseEvent<HTMLButtonElement>) => void;
//   fstExchange?: string;
//   fstBase?: string;
//   fstQuote?: string;
//   fstDiff?: number;
//   fstLastPrice?: number;
//   fstLastPriceChange?: number;
//   fstLastPriceChangePercent?: number;
//   fstVolume24h?: number;
//   sndExchange?: string;
//   sndBase?: string;
//   sndQuote?: string;
//   sndDiff?: number;
//   sndLastPrice?: number;
//   sndLastPriceChange?: number;
//   sndLastPriceChangePercent?: number;
//   sndVolume24h?: number;
//   thdExchange?: string;
//   thdBase?: string;
//   thdQuote?: string;
//   thdDiff?: number;
//   thdLastPrice?: number;
//   thdLastPriceChange?: number;
//   thdLastPriceChangePercent?: number;
//   thdVolume24h?: number;
//   frtExchange?: string;
//   frtBase?: string;
//   frtQuote?: string;
//   frtDiff?: number;
//   frtLastPrice?: number;
//   frtLastPriceChange?: number;
//   frtLastPriceChangePercent?: number;
//   frtVolume24h?: number;
// }

// const CryptoItemContent = memo(function CryptoItemContent({
//   t,
//   assetStat,
//   onClick,
//   className,
//   language,
//   currency,
//   priceScale,
//   isFilled,
//   toggleIsFilled,
//   fstExchange,
//   fstBase,
//   fstQuote,
//   fstDiff,
//   fstLastPrice,
//   fstLastPriceChange,
//   fstLastPriceChangePercent,
//   fstVolume24h,
//   sndExchange,
//   sndBase,
//   sndQuote,
//   sndLastPrice,
//   sndLastPriceChange,
//   sndLastPriceChangePercent,
//   sndVolume24h,
//   thdExchange,
//   thdBase,
//   thdQuote,
//   thdLastPrice,
//   thdLastPriceChange,
//   thdLastPriceChangePercent,
//   thdVolume24h,
//   frtExchange,
//   frtBase,
//   frtQuote,
//   frtLastPrice,
//   frtLastPriceChange,
//   frtLastPriceChangePercent,
//   frtVolume24h,
// }: CryptoItemContentProps) {
//   const name =
//     language === 'en'
//       ? assetStat.asset.name || 'Unknown'
//       : language === 'ko'
//         ? assetStat.asset.nameKo || 'Unknown'
//         : assetStat.asset.nameJa || 'Unknown';

//   return (
//     <Button
//       variant="outline"
//       onClick={() => onClick?.(assetStat)}
//       className={cn(
//         'h-[120.83px] w-full flex-col items-start justify-start gap-0 rounded-xl shadow-sm shadow-border/70 @5xl:h-[124.83px] dark:shadow-none',
//         'group relative overflow-hidden rounded-xl bg-muted/40 p-3.5 @5xl:p-4 dark:bg-muted/20',
//         'transform border border-transparent transition-[translate,border-color,background-color,box-shadow] duration-150 dark:border-border/60',
//         'hover:-translate-y-1 hover:border-border hover:bg-muted/20 hover:shadow-lg dark:shadow-none dark:hover:border-ring/50 dark:hover:bg-background',
//         className,
//       )}
//     >
//       <div className="w-full">
//         {/* 즐겨찾기 */}
//         <aside
//           className={cn(
//             'top-[4px] left-[4px] rounded-2xl p-[3px]',
//             'absolute transition-[opacity,background-color] duration-150',
//             isFilled
//               ? 'd:opacity-100'
//               : 'd:bg-accent d:opacity-0 d:group-hover:opacity-100 d:dark:bg-accent/60',
//           )}
//           onClick={toggleIsFilled}
//         >
//           <FillStar
//             className={cn(
//               'size-2.5 text-accent-foreground/20 @5xl:size-3 dark:text-accent-foreground/40',
//               {
//                 'text-yellow-400/85! dark:text-yellow-500/90!': isFilled,
//               },
//             )}
//             isFilled={isFilled}
//           />
//         </aside>
//         {/* 이름&심볼, 가격 */}
//         <div className="flex w-full items-start justify-between gap-1">
//           {/* 이름&심볼 */}
//           <div className="flex max-w-3/4 shrink-1 items-center gap-2.5 overflow-hidden">
//             {assetStat.asset.avatarSvg ? (
//               <SvgRenderer
//                 svg={assetStat.asset.avatarSvg}
//                 className="size-8.5 shrink-0 overflow-hidden rounded-full [&>svg]:h-full! [&>svg]:w-full!"
//               />
//             ) : (
//               <Avatar
//                 src={assetStat.asset.avatar.medium}
//                 fallback={assetStat.asset.symbol.substring(0, 2)}
//                 className="size-8.5! shrink-0"
//               />
//             )}
//             <div className="shrink-1 truncate text-left">
//               <h3
//                 className={cn('mb-[2px] truncate text-sm font-medium tracking-tight', {
//                   'tracking-tighter':
//                     language === Language.KO
//                       ? name.length > 6 && name.length < 10
//                       : name.length > 8 && name.length < 12,
//                   'tracking-[-1px]':
//                     language === Language.KO ? name.length >= 10 : name.length >= 12,
//                 })}
//               >
//                 {name}
//               </h3>
//               <p className="text-xs text-muted-foreground">{assetStat.asset.symbol}</p>
//             </div>
//           </div>
//           {/* 가격 */}
//           <div className="shrink-0">
//             {(fstLastPrice || assetStat) && (
//               <MainTicker
//                 asset={assetStat.asset}
//                 assetStat={assetStat}
//                 exchange={fstExchange}
//                 base={fstBase ?? assetStat.asset.symbol}
//                 quote={fstQuote ?? Currency.USD}
//                 priceScale={priceScale}
//                 diff={fstDiff ?? 0}
//                 lastPrice={fstLastPrice ?? assetStat?.lastPrice ?? 0}
//                 lastPriceChange={fstLastPriceChange ?? assetStat?.lastPriceChange ?? 0}
//                 lastPriceChangePercent={
//                   fstLastPriceChangePercent ?? assetStat?.lastPriceChangePercent ?? 0
//                 }
//                 volume24h={fstVolume24h ?? assetStat?.volume24h ?? 0}
//               />
//             )}
//           </div>
//         </div>
//         {/* 하단 */}
//         <div className="mt-4 flex justify-between gap-1 overflow-hidden">
//           {!sndLastPrice && !thdLastPrice && !frtLastPrice && (
//             <p className="mt-1 w-full truncate text-center text-xs text-muted-foreground/30 dark:text-muted-foreground/20">
//               {t.noAdditionalMarket}
//             </p>
//           )}
//           {sndLastPrice && (
//             <div>
//               <SideTicker
//                 asset={assetStat.asset}
//                 language={language}
//                 currency={currency}
//                 exchange={sndExchange}
//                 base={sndBase}
//                 quote={sndQuote}
//                 priceScale={priceScale}
//                 lastPrice={sndLastPrice}
//                 lastPriceChange={sndLastPriceChange}
//                 lastPriceChangePercent={sndLastPriceChangePercent}
//                 volume24h={sndVolume24h}
//                 basePrice={fstLastPrice ?? assetStat?.lastPrice ?? 0}
//                 baseQuote={fstQuote ?? 'USDC'}
//               />
//             </div>
//           )}
//           {thdLastPrice && (
//             <div>
//               <SideTicker
//                 asset={assetStat.asset}
//                 language={language}
//                 currency={currency}
//                 exchange={thdExchange}
//                 base={thdBase}
//                 quote={thdQuote}
//                 priceScale={priceScale}
//                 lastPrice={thdLastPrice}
//                 lastPriceChange={thdLastPriceChange}
//                 lastPriceChangePercent={thdLastPriceChangePercent}
//                 volume24h={thdVolume24h}
//                 basePrice={fstLastPrice ?? assetStat?.lastPrice ?? 0}
//                 baseQuote={fstQuote ?? 'USDC'}
//               />
//             </div>
//           )}
//           {frtLastPrice && (
//             <div>
//               <SideTicker
//                 asset={assetStat.asset}
//                 language={language}
//                 currency={currency}
//                 exchange={frtExchange}
//                 base={frtBase}
//                 quote={frtQuote}
//                 priceScale={priceScale}
//                 lastPrice={frtLastPrice}
//                 lastPriceChange={frtLastPriceChange}
//                 lastPriceChangePercent={frtLastPriceChangePercent}
//                 volume24h={frtVolume24h}
//                 basePrice={fstLastPrice ?? assetStat?.lastPrice ?? 0}
//                 baseQuote={fstQuote ?? 'USDC'}
//               />
//             </div>
//           )}
//         </div>
//       </div>
//     </Button>
//   );
// });
