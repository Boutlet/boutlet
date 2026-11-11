import {
  Check,
  ChevronDown,
  FlaskConical,
  Search,
  ShoppingBag,
  SlidersHorizontal,
} from 'lucide-react';
import { useState } from 'react';
import { Form, Link, useLocation, useSearchParams } from 'react-router';

import { Button } from '~/components/ui/primitives/button';
import { Checkbox } from '~/components/ui/primitives/checkbox';
import { Input } from '~/components/ui/primitives/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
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

import { outletCopy } from './outlet-copy';
import { OutletProductList } from './outlet-product-list';

const categories = ['all', 'crypto', 'finance', 'ai', 'society'] as const;
function FilterMenu({
  label,
  value,
  options,
  disabled,
  onChange,
  topic = false,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  disabled: boolean;
  onChange: (value: string) => void;
  topic?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        appearance="outline"
        tone="neutral"
        size="sm"
        disabled={disabled}
        className="h-9 rounded-full px-3.5 shadow-none"
        aria-label={label}
      >
        {topic && <SlidersHorizontal className="size-3.5" aria-hidden="true" />}
        {label}
        <ChevronDown className="size-3.5" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="min-w-48 p-2"
        aria-label={label}
      >
        <div role="group" aria-label={label} className="flex flex-col gap-1">
          {options.map((option) => (
            <Button
              key={option.value}
              appearance={value === option.value ? 'soft' : 'ghost'}
              tone={value === option.value ? 'brand' : 'neutral'}
              size="sm"
              aria-pressed={value === option.value}
              className="w-full justify-start"
              onClick={() => {
                setOpen(false);
                onChange(option.value);
              }}
            >
              <Check
                className={`size-3.5 ${value === option.value ? '' : 'invisible'}`}
                aria-hidden="true"
              />
              {option.label}
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function OutletContent({
  data,
  library = false,
  loading = false,
}: {
  data: OutletLoaderData;
  library?: boolean;
  loading?: boolean;
}) {
  const copy = outletCopy(data.scope.language);
  const location = useLocation();
  const [, setParams] = useSearchParams();
  const { filters } = data;
  const signedIn = Boolean(data.scope.viewerId);
  const change = (patch: Partial<OutletFilters>) =>
    setParams(outletQueryParams({ ...filters, ...patch }), { preventScrollReset: true });
  const prices = ['10', '20', '50'];
  if (filters.maxPrice && !prices.includes(filters.maxPrice))
    prices.unshift(filters.maxPrice);
  const priceOptions = [
    { value: '', label: copy.allPrices },
    ...prices.map((amount) => ({
      value: amount,
      label: copy.upTo.replace('{amount}', amount),
    })),
  ];
  const sortOptions: { value: OutletFilters['sort']; label: string; hint?: string }[] = [
    { value: 'rank', label: copy.rank, hint: copy.rankHint },
    { value: 'price-asc', label: copy.priceAsc },
    { value: 'price-desc', label: copy.priceDesc },
    { value: 'sales', label: copy.sales, hint: copy.salesHint },
    { value: 'latest', label: copy.latest },
  ];
  const showControls = !library || signedIn;
  return (
    <div className="space-y-6">
      <h1 className="sr-only">{library ? copy.library : copy.products}</h1>
      <p className="flex items-start gap-2 rounded-xl bg-brand-soft px-4 py-3 text-sm leading-relaxed text-brand-text">
        <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {copy.testnet}
      </p>
      {showControls && (
        <Form
          method="get"
          action={location.pathname}
          preventScrollReset
          role="search"
          className="flex min-h-14 items-center gap-2 rounded-xl border border-border-strong bg-surface px-3 shadow-xs transition-shadow focus-within:ring-2 focus-within:ring-brand-ring t:px-4"
        >
          {Array.from(outletQueryParams(filters))
            .filter(([key]) => key !== 'q')
            .map(([key, value]) => (
              <input key={key} type="hidden" name={key} value={value} />
            ))}
          <span className="hidden shrink-0 border-r border-border-subtle pr-4 text-xs font-medium text-brand-text @min-[650px]:block">
            {copy.products}
          </span>
          <Input
            key={filters.q}
            type="search"
            name="q"
            defaultValue={filters.q}
            maxLength={120}
            aria-label={copy.search}
            placeholder={copy.search}
            className="h-12 min-w-0 flex-1 rounded-none border-0 bg-transparent px-1 text-sm shadow-none focus-visible:ring-0"
          />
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
      )}
      <Tabs
        value={library ? 'library' : 'all'}
        appearance="underline"
        tone="neutral"
        size="lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle">
          <TabsList aria-label={copy.title} className="border-b-0">
            <TabsTab value="all" nativeButton={false} render={<Link to="/outlet" />}>
              {copy.all}
            </TabsTab>
            <TabsTab
              value="library"
              nativeButton={false}
              render={<Link to="/outlet/library" />}
            >
              {copy.library}
            </TabsTab>
            <TabsIndicator />
          </TabsList>
          {showControls && (
            <div className="flex gap-2 pb-2">
              <FilterMenu
                topic
                label={filters.category === 'all' ? copy.topic : copy[filters.category]}
                value={filters.category}
                disabled={loading}
                options={categories.map((category) => ({
                  value: category,
                  label: category === 'all' ? copy.allTopics : copy[category],
                }))}
                onChange={(category) =>
                  change({ category: category as OutletFilters['category'] })
                }
              />
              {!library && (
                <FilterMenu
                  label={
                    filters.maxPrice
                      ? copy.upTo.replace('{amount}', filters.maxPrice)
                      : copy.price
                  }
                  value={filters.maxPrice}
                  disabled={loading}
                  options={priceOptions}
                  onChange={(maxPrice) => change({ maxPrice })}
                />
              )}
            </div>
          )}
        </div>
        <TabsPanel value={library ? 'library' : 'all'} className="space-y-5 pt-4">
          {library && !signedIn ? (
            <div className="space-y-4 rounded-2xl border border-border-subtle p-8 text-center">
              <ShoppingBag
                className="mx-auto size-8 text-muted-foreground"
                aria-hidden="true"
              />
              <p className="text-sm text-muted-foreground">{copy.loginMessage}</p>
              <Button onClick={() => openLoginDialog()}>{copy.login}</Button>
            </div>
          ) : (
            <>
              {!library && (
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
                      {copy.hideOwned}
                    </label>
                  )}
                </div>
              )}
              <OutletProductList data={data} library={library} loading={loading} />
            </>
          )}
        </TabsPanel>
      </Tabs>
    </div>
  );
}
