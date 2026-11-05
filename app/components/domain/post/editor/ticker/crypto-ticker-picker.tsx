import { useEffect, useId, useRef, useState } from 'react';

import { OrderBy } from '~/common/constants';
import { MarketIcon } from '~/components/icons/market-icon';
import {
  Autocomplete,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteInputGroup,
  AutocompleteItem,
  AutocompleteList,
} from '~/components/ui/primitives/autocomplete';
import { Button } from '~/components/ui/primitives/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/primitives/dialog';
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerPanel,
  DrawerTitle,
} from '~/components/ui/primitives/drawer';
import { useMobileQuery } from '~/hooks/use-media-query';
import { cryptoListApi } from '~/lib/api/data-hub/crypto/crypto.api';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { marketAssetName } from '~/lib/markets/presentation';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

import {
  cryptoTickerPropsFromAsset,
  rankCryptoTickerResults,
} from '../blocks/crypto-ticker-editor-utils';

export function CryptoTickerPicker({
  disabled,
  onClose,
  onSelect,
}: {
  disabled?: boolean;
  onClose: () => void;
  onSelect: (identity: { assetSlug: string; symbol: string }) => void;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const mobile = useMobileQuery();
  const input = useRef<HTMLInputElement>(null);
  const composingRef = useRef(false);
  const [composing, setComposing] = useState(false);
  const [query, setQuery] = useState('');
  const [assets, setAssets] = useState<CryptoAsset[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  const id = useId();

  useEffect(() => {
    const controller = new AbortController();
    if (composing) return () => controller.abort();
    // One request after typing settles; abort both in-flight responses and timers
    // on edits, IME composition, closing the picker, or a retry.
    const timer = setTimeout(async () => {
      const keyword = query.trim();
      const response = await cryptoListApi(
        {
          keyword,
          orderBy: keyword ? undefined : OrderBy.MARKET_CAP,
          limit: 10,
          compact: true,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (!response.ok || !Array.isArray(response.data?.items)) {
        setStatus('error');
        return;
      }
      setAssets(rankCryptoTickerResults(response.data.items, query));
      setStatus('ready');
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, composing, retry]);

  const content = (
    <div className="space-y-3" data-no-post-open>
      <Autocomplete
        inline
        open
        mode="none"
        items={assets}
        filteredItems={assets}
        value={query}
        itemToStringValue={(asset: CryptoAsset) => asset.symbol}
        onValueChange={(value) => {
          setAssets([]);
          setStatus('loading');
          setQuery(value);
        }}
        autoHighlight
      >
        <label htmlFor={id} className="sr-only">
          {ui('cryptoTicker.searchPlaceholder')}
        </label>
        <AutocompleteInputGroup>
          <MarketIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 z-1 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <AutocompleteInput
            id={id}
            ref={input}
            className="pl-9"
            maxLength={100}
            placeholder={ui('cryptoTicker.searchPlaceholder')}
            disabled={disabled}
            onCompositionStart={() => {
              composingRef.current = true;
              setAssets([]);
              setStatus('loading');
              setComposing(true);
            }}
            onCompositionEnd={(event) => {
              composingRef.current = false;
              setQuery(event.currentTarget.value);
              setComposing(false);
            }}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                (composingRef.current || event.nativeEvent.isComposing)
              ) {
                event.preventDefault();
                event.stopPropagation();
              }
            }}
          />
        </AutocompleteInputGroup>
        <div className="mt-3 min-h-48" aria-busy={status === 'loading'}>
          {status === 'loading' && (
            <p role="status" className="p-4 text-sm text-muted-foreground">
              {ui('cryptoTicker.searching')}
            </p>
          )}
          {status === 'error' && (
            <div role="alert" className="space-y-3 p-4 text-sm text-muted-foreground">
              <p>{ui('cryptoTicker.searchFailed')}</p>
              <Button
                appearance="outline"
                tone="neutral"
                size="sm"
                onClick={() => {
                  setStatus('loading');
                  setRetry((value) => value + 1);
                }}
              >
                {ui('cryptoTicker.retry')}
              </Button>
            </div>
          )}
          {status === 'ready' && (
            <AutocompleteEmpty>{ui('cryptoTicker.noResults')}</AutocompleteEmpty>
          )}
          <AutocompleteList className="max-h-[min(22rem,45dvh)]">
            {(asset: CryptoAsset) => (
              <AutocompleteItem
                key={asset.slug}
                value={asset}
                disabled={disabled}
                onClick={() => {
                  if (composingRef.current || disabled) return;
                  const props = cryptoTickerPropsFromAsset(asset);
                  if (props) onSelect(props);
                }}
                className="min-h-14 gap-3"
              >
                {asset.logo?.small || asset.logo?.tiny ? (
                  <img
                    src={asset.logo.small || asset.logo.tiny}
                    alt=""
                    loading="lazy"
                    className="size-8 shrink-0 rounded-full object-contain"
                  />
                ) : (
                  <MarketIcon
                    aria-hidden="true"
                    className="size-8 shrink-0 text-muted-foreground"
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{asset.symbol}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {marketAssetName(asset, language)}
                  </span>
                </span>
                <span className="max-w-[35%] truncate text-xs text-muted-foreground">
                  {asset.slug}
                </span>
              </AutocompleteItem>
            )}
          </AutocompleteList>
        </div>
      </Autocomplete>
    </div>
  );
  if (mobile)
    return (
      <Drawer
        open
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        swipeDirection="down"
      >
        <DrawerPanel
          className="data-[swipe-direction=down]:max-h-[90dvh]"
          initialFocus={input}
          finalFocus={false}
        >
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>{ui('cryptoTicker.pickerTitle')}</DrawerTitle>
              <DrawerDescription>
                {ui('cryptoTicker.pickerDescription')}
              </DrawerDescription>
            </DrawerHeader>
            <DrawerBody className="min-h-0 overflow-y-auto px-5 pb-6">
              {content}
            </DrawerBody>
          </DrawerContent>
        </DrawerPanel>
      </Drawer>
    );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent size="md" initialFocus={input} finalFocus={false}>
        <DialogHeader>
          <DialogTitle>{ui('cryptoTicker.pickerTitle')}</DialogTitle>
          <DialogDescription>{ui('cryptoTicker.pickerDescription')}</DialogDescription>
        </DialogHeader>
        <DialogBody className="-mx-1 px-1 py-1">{content}</DialogBody>
      </DialogContent>
    </Dialog>
  );
}
