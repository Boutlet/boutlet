import { useInfiniteQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

import { ServiceThumbnailImage } from '~/components/domain/paid-services/service-thumbnail-image';
import { servicePrice } from '~/components/domain/paid-services/service-widget';
import { ServiceProductIcon } from '~/components/icons/service-product-icon';
import {
  Autocomplete,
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
import { useDebounce } from '~/hooks/use-debounce';
import { useMobileQuery } from '~/hooks/use-media-query';
import { uiLanguage, useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { getServiceContent } from '~/lib/paid-services/localization';
import type { ServiceDto } from '~/lib/paid-services/types';

function searchText(value: string) {
  return value.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
}

function ServiceOption({
  service,
  query,
  onSelect,
  disabled,
  locale,
}: {
  service: ServiceDto;
  query: string;
  onSelect: () => void;
  disabled: boolean;
  locale: string;
}) {
  const { title } = getServiceContent(service, locale);
  const needle = searchText(query);
  const matchedTitle =
    needle && !searchText(title).includes(needle)
      ? Object.values(service.title).find(
          (value) => value && searchText(value).includes(needle),
        )
      : undefined;
  const plan = service.plans.find((option) => option.enabled);
  return (
    <AutocompleteItem
      value={service}
      disabled={disabled}
      onClick={onSelect}
      className="min-h-14 gap-2 t:gap-3"
    >
      <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-md bg-neutral-soft text-muted-foreground t:size-10">
        <ServiceProductIcon aria-hidden="true" className="size-4" />
        <ServiceThumbnailImage
          thumbnail={service.thumbnail}
          className="absolute inset-0 size-full object-cover"
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {matchedTitle || service.sellerName}
        </span>
      </span>
      {plan && (
        <span className="hidden shrink-0 text-xs tabular-nums t:inline">
          {servicePrice(plan)}
        </span>
      )}
    </AutocompleteItem>
  );
}

export function PaidServicePicker({
  disabled,
  sessionViewerId,
  onSelect,
  onClose,
}: {
  disabled: boolean;
  sessionViewerId: string;
  onSelect: (service: ServiceDto) => void;
  onClose: () => void;
}) {
  const ui = useUiTranslation();
  const locale = uiLanguage(useUiLanguage());
  const copy = serviceCopy(locale);
  const mobile = useMobileQuery();
  const input = useRef<HTMLInputElement>(null);
  const composingRef = useRef(false);
  const [term, setTerm] = useState('');
  const [composing, setComposing] = useState(false);
  const keyword = useDebounce(term.trim(), 250);
  const waiting = composing || keyword !== term.trim();
  const query = useInfiniteQuery({
    queryKey: ['post-editor-service-picker', sessionViewerId, locale, keyword],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({ embeddable: 'true' });
      if (keyword) params.set('q', keyword);
      if (pageParam) params.set('cursor', pageParam);
      return serviceRequest<{ items: ServiceDto[]; cursor: string | null }>('services', {
        query: params,
        locale,
        signal,
      });
    },
    getNextPageParam: (page) => page.cursor || undefined,
    enabled: !waiting,
    gcTime: 0,
    retry: false,
  });
  const loading = waiting || query.isPending;
  const items = useMemo(
    () =>
      loading || query.isRefetchError
        ? []
        : [
            ...new Map(
              query.data?.pages.flatMap((page) =>
                page.items.map((service) => [service.id, service] as const),
              ),
            ).values(),
          ],
    [loading, query.isRefetchError, query.data],
  );
  const content = (
    <div className="space-y-3" data-no-post-open>
      <Autocomplete
        inline
        open
        autoHighlight
        mode="none"
        items={items}
        filteredItems={items}
        itemToStringValue={(service: ServiceDto) =>
          getServiceContent(service, locale).title
        }
        value={term}
        onValueChange={setTerm}
      >
        <AutocompleteInputGroup>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 z-1 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <AutocompleteInput
            ref={input}
            disabled={disabled}
            className="pl-9"
            aria-label={ui('editor.servicePickerSearch')}
            placeholder={ui('editor.servicePickerSearch')}
            maxLength={150}
            onCompositionStart={() => {
              composingRef.current = true;
              setComposing(true);
            }}
            onCompositionEnd={(event) => {
              composingRef.current = false;
              setTerm(event.currentTarget.value);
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
        <div className="mt-3" aria-busy={loading}>
          {loading ? (
            <p role="status" className="p-3 text-muted-foreground">
              {copy.loading}
            </p>
          ) : (
            <>
              <AutocompleteList className="max-h-[min(22rem,45dvh)]">
                {(service: ServiceDto) => (
                  <ServiceOption
                    key={service.id}
                    service={service}
                    query={keyword}
                    locale={locale}
                    disabled={disabled}
                    onSelect={() => {
                      if (!composingRef.current && !disabled) onSelect(service);
                    }}
                  />
                )}
              </AutocompleteList>
              {query.isError && (
                <div role="alert" className="space-y-2 p-2">
                  <p className="text-sm text-danger-text">
                    {ui('editor.servicePickerFailed')}
                  </p>
                  <Button
                    size="sm"
                    appearance="outline"
                    tone="neutral"
                    onClick={() =>
                      query.isFetchNextPageError
                        ? void query.fetchNextPage()
                        : void query.refetch()
                    }
                  >
                    {ui('editor.tryAgain_0c767')}
                  </Button>
                </div>
              )}
              {!query.isError && !items.length && (
                <p role="status" className="p-3 text-muted-foreground">
                  {ui(
                    keyword
                      ? 'editor.servicePickerNoResults'
                      : 'editor.servicePickerEmpty',
                  )}
                </p>
              )}
              {!query.isError && query.hasNextPage && (
                <Button
                  className="w-full"
                  size="sm"
                  appearance="ghost"
                  tone="neutral"
                  loading={query.isFetchingNextPage}
                  onClick={() => void query.fetchNextPage({ cancelRefetch: false })}
                >
                  {ui('markets.loadMore')}
                </Button>
              )}
            </>
          )}
        </div>
      </Autocomplete>
    </div>
  );
  const handleOpen = (open: boolean) => {
    if (!open) onClose();
  };
  if (mobile)
    return (
      <Drawer open onOpenChange={handleOpen} swipeDirection="down">
        <DrawerPanel
          initialFocus={false}
          finalFocus={false}
          className="data-[swipe-direction=down]:max-h-[90dvh]"
        >
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>{ui('editor.servicePickerTitle')}</DrawerTitle>
              <DrawerDescription>
                {ui('editor.servicePickerDescription')}
              </DrawerDescription>
            </DrawerHeader>
            <DrawerBody className="min-h-0 overflow-y-auto pb-6">{content}</DrawerBody>
          </DrawerContent>
        </DrawerPanel>
      </Drawer>
    );
  return (
    <Dialog open onOpenChange={handleOpen}>
      <DialogContent
        size="md"
        initialFocus={input}
        finalFocus={false}
        className="max-h-[calc(100dvh-3rem)]"
      >
        <DialogHeader>
          <DialogTitle>{ui('editor.servicePickerTitle')}</DialogTitle>
          <DialogDescription>{ui('editor.servicePickerDescription')}</DialogDescription>
        </DialogHeader>
        <DialogBody className="-mx-1 min-h-0 overflow-y-auto px-1 py-1">
          {content}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
