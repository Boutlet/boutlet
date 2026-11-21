import {
  Check,
  Files,
  FlaskConical,
  ReceiptText,
  Search,
  ShoppingBag,
  Store,
  X,
} from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';
import { Form, Link, useLocation, useSearchParams } from 'react-router';

import { HeartIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { Checkbox } from '~/components/ui/primitives/checkbox';
import { Input } from '~/components/ui/primitives/input';
import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  TabsTab,
} from '~/components/ui/primitives/tabs';
import type { OutletFilters, OutletLoaderData } from '~/lib/outlet/outlet.types';
import { outletQueryParams } from '~/lib/outlet/outlet-query';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import { type OutletCopy, outletCopy } from './outlet-copy';
import { OutletProductList } from './outlet-product-list';
import { OutletTopicFilter } from './outlet-topic-filter';

function OutletSearch({
  pathname,
  filters,
  copy,
  loading,
  chips,
  onReset,
}: {
  pathname: string;
  filters: OutletFilters;
  copy: OutletCopy;
  loading: boolean;
  chips: { label: string; remove: () => void }[];
  onReset: () => void;
}) {
  const [value, setValue] = useState(filters.q);
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-4">
      <Form
        method="get"
        action={pathname}
        preventScrollReset
        role="search"
        className="flex min-h-14 items-center gap-2 rounded-xl border border-border-strong bg-surface px-3 shadow-xs transition-shadow focus-within:ring-2 focus-within:ring-brand-ring t:px-4"
      >
        {Array.from(outletQueryParams(filters))
          .filter(([key]) => key !== 'q')
          .map(([key, value]) => (
            <input key={key} type="hidden" name={key} value={value} />
          ))}
        {chips.length ? (
          <div className="flex max-w-[50%] flex-wrap items-center gap-1 py-1">
            {chips.map(({ label, remove }) => (
              <Button
                key={label}
                type="button"
                appearance="soft"
                tone="neutral"
                size="sm"
                disabled={loading}
                aria-label={copy.removeTopic.replace('{topic}', label)}
                onClick={remove}
                className="h-8 max-w-full min-w-0 rounded-md px-2 text-xs"
              >
                <span className="truncate">{label}</span>
                <X className="size-3.5 shrink-0" aria-hidden="true" strokeWidth={1.75} />
              </Button>
            ))}
          </div>
        ) : (
          <ShoppingBag
            className="size-5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        )}
        <Input
          ref={inputRef}
          type="search"
          name="q"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={120}
          aria-label={copy.search}
          placeholder={copy.search}
          className="h-12 min-w-0 flex-1 rounded-none border-0 bg-transparent px-1 text-sm shadow-none focus-visible:ring-0 [&::-webkit-search-cancel-button]:appearance-none"
        />
        {value.length > 0 && (
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="sm"
            iconOnly
            aria-label={copy.clearSearchText}
            className="shrink-0 text-muted-foreground"
            onClick={() => {
              setValue('');
              inputRef.current?.focus();
            }}
          >
            <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
          </Button>
        )}
        <Button
          type="submit"
          iconOnly
          aria-label={copy.searchButton}
          appearance="ghost"
          tone="neutral"
          size="sm"
          disabled={loading}
          className="size-9 shrink-0"
        >
          <Search className="size-5" aria-hidden="true" />
        </Button>
      </Form>
      {filters.q && (
        <div className="flex flex-wrap items-center gap-2 px-1 text-sm text-muted-foreground">
          <p className="min-w-0 wrap-anywhere" role="status">
            <span className="font-medium text-foreground">“{filters.q}”</span>{' '}
            {copy.searchResults}
          </p>
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="sm"
            className="shrink-0"
            onClick={onReset}
          >
            <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {copy.resetSearch}
          </Button>
        </div>
      )}
    </div>
  );
}

export function OutletContent({
  data,
  library = false,
  favorites = false,
  loading = false,
  children,
}: {
  data: OutletLoaderData;
  library?: boolean;
  favorites?: boolean;
  loading?: boolean;
  children?: ReactNode;
}) {
  const copy = outletCopy(data.scope.language);
  const location = useLocation();
  const [, setParams] = useSearchParams();
  const { filters } = data;
  const signedIn = Boolean(data.scope.viewerId);
  const change = (patch: Partial<OutletFilters>) =>
    setParams(outletQueryParams({ ...filters, ...patch }), { preventScrollReset: true });
  const showControls = !(library || favorites) || signedIn;
  const view = favorites ? 'favorites' : library ? 'library' : 'all';
  const type = filters.type ?? 'all';
  const chips = [];
  if (data.scope.servicesEnabled && type !== 'all') {
    chips.push({
      label: type === 'section' ? copy.paidSection : copy.paidService,
      remove: () => change({ type: 'all' }),
    });
  }
  if (filters.category !== 'all') {
    chips.push({
      label: copy[filters.category],
      remove: () => change({ category: 'all' }),
    });
  }
  return (
    <div className="space-y-6">
      <h1 className="sr-only">
        {favorites ? copy.favorites : library ? copy.library : copy.products}
      </h1>
      <p className="flex items-start gap-2 rounded-xl bg-brand-soft px-4 py-3 text-sm leading-relaxed text-brand-text">
        <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {copy.testnet}
      </p>
      {data.scope.servicesEnabled && (
        <nav
          className="flex flex-wrap items-center gap-x-2 gap-y-1"
          aria-label={copy.serviceTools}
        >
          {[
            { to: '/services/orders', label: copy.serviceOrders, Icon: ReceiptText },
            { to: '/services/results', label: copy.myResults, Icon: Files },
            { to: '/services/seller', label: copy.sellerCenter, Icon: Store },
          ].map(({ to, label, Icon }) => (
            <Button
              key={to}
              size="sm"
              appearance="ghost"
              tone="neutral"
              className="gap-1.5 px-2"
              nativeButton={!signedIn}
              render={signedIn ? <Link to={to} /> : undefined}
              onClick={signedIn ? undefined : () => openLoginDialog()}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </Button>
          ))}
        </nav>
      )}
      {showControls && (
        <OutletSearch
          key={JSON.stringify([location.key, filters.q])}
          pathname={location.pathname}
          filters={filters}
          copy={copy}
          loading={loading}
          chips={chips}
          onReset={() => change({ q: '' })}
        />
      )}
      <Tabs value={view} appearance="underline" tone="neutral" size="lg">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle">
          <TabsList
            aria-label={copy.title}
            className="self-end overflow-x-auto overflow-y-hidden group-data-[appearance=underline]/tabs:data-[orientation=horizontal]:border-b-0"
          >
            <TabsTab value="all" nativeButton={false} render={<Link to="/outlet" />}>
              {copy.all}
            </TabsTab>
            <TabsTab
              value="favorites"
              nativeButton={false}
              render={<Link to="/outlet/favorites" />}
            >
              {copy.favorites}
            </TabsTab>
            <TabsTab
              value="library"
              nativeButton={false}
              render={<Link to="/outlet/library" />}
            >
              {copy.library}
            </TabsTab>
            <TabsIndicator className="group-data-[appearance=underline]/tabs:data-[orientation=horizontal]:bottom-0" />
          </TabsList>
          {showControls && (
            <div className="flex gap-2 pb-2">
              <OutletTopicFilter
                category={filters.category}
                type={type}
                servicesEnabled={Boolean(data.scope.servicesEnabled)}
                language={data.scope.language}
                disabled={loading}
                onChange={change}
              />
            </div>
          )}
        </div>
        <TabsPanel value={view} className="space-y-5 pt-4">
          {children ?? (
            <OutletResults
              data={data}
              library={library}
              favorites={favorites}
              loading={loading}
            />
          )}
        </TabsPanel>
      </Tabs>
    </div>
  );
}

/** Only this region changes when navigating between the nested Outlet routes. */
export function OutletResults({
  data,
  library = false,
  favorites = false,
  loading = false,
}: {
  data: OutletLoaderData;
  library?: boolean;
  favorites?: boolean;
  loading?: boolean;
}) {
  const copy = outletCopy(data.scope.language);
  const [, setParams] = useSearchParams();
  const { filters } = data;
  const signedIn = Boolean(data.scope.viewerId);
  const change = (patch: Partial<OutletFilters>) =>
    setParams(outletQueryParams({ ...filters, ...patch }), { preventScrollReset: true });
  const sortOptions: { value: OutletFilters['sort']; label: string; hint?: string }[] = [
    { value: 'rank', label: copy.rank, hint: copy.rankHint },
    { value: 'price-asc', label: copy.priceAsc },
    { value: 'price-desc', label: copy.priceDesc },
    { value: 'sales', label: copy.sales, hint: copy.salesHint },
    { value: 'latest', label: copy.latest },
  ];
  const hideOwnedLabels = {
    all: copy.hideOwnedMixed,
    section: copy.hideOwned,
    service: copy.hideUsableServices,
  };
  return (library || favorites) && !signedIn ? (
    <div className="space-y-4 rounded-2xl border border-border-subtle p-8 text-center">
      {favorites ? (
        <HeartIcon className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
      ) : (
        <ShoppingBag
          className="mx-auto size-8 text-muted-foreground"
          aria-hidden="true"
        />
      )}
      <p className="text-sm text-muted-foreground">
        {favorites ? copy.favoritesLoginMessage : copy.loginMessage}
      </p>
      <Button onClick={() => openLoginDialog()}>{copy.login}</Button>
    </div>
  ) : (
    <>
      {!library && !favorites && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div
            role="group"
            aria-label={copy.sort}
            className="flex flex-wrap items-center gap-x-1 gap-y-1"
          >
            {sortOptions.map((option) => (
              <Button
                key={option.value}
                type="button"
                appearance="ghost"
                tone={filters.sort === option.value ? 'brand' : 'neutral'}
                size="sm"
                aria-pressed={filters.sort === option.value}
                title={option.hint}
                disabled={loading}
                onClick={() => change({ sort: option.value })}
                className={`h-8 rounded-md px-2 text-xs t:text-sm ${filters.sort === option.value ? 'font-semibold' : 'text-muted-foreground'}`}
              >
                {filters.sort === option.value && (
                  <Check className="size-3.5" aria-hidden="true" />
                )}
                {option.label}
              </Button>
            ))}
          </div>
          {signedIn && (
            <label className="flex min-h-8 cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <Checkbox
                checked={filters.hideOwned}
                disabled={loading}
                onCheckedChange={(hideOwned) => change({ hideOwned })}
              />
              {
                hideOwnedLabels[
                  data.scope.servicesEnabled ? (filters.type ?? 'all') : 'section'
                ]
              }
            </label>
          )}
        </div>
      )}
      <OutletProductList
        data={data}
        library={library}
        favorites={favorites}
        loading={loading}
      />
    </>
  );
}
