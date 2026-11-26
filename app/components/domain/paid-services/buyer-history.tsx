import { type ComponentType, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import type { IconProps } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { serviceRequest } from '~/lib/paid-services/client';

export type ServicePage<T> = { items: T[]; cursor: string | null };

export function useBuyerPages<T extends { id: string; kind?: string }>(
  path: 'service-orders' | 'service-results' | 'service-runs' | 'outlet/purchases',
  initial: ServicePage<T>,
  { language, serviceId }: { language: string; serviceId?: string },
) {
  const [loaded, setLoaded] = useState<{
    first: ServicePage<T>;
    list: ServicePage<T>;
  } | null>(null);
  const list = loaded?.first === initial ? loaded.list : initial;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function more() {
    if (!list.cursor || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError(false);
    try {
      const next = await serviceRequest<ServicePage<T>>(path, {
        locale: language,
        query: new URLSearchParams({
          cursor: list.cursor,
          ...(serviceId && { serviceId }),
        }),
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        const key = (item: T) => `${item.kind ?? ''}:${item.id}`;
        const seen = new Set(list.items.map(key));
        setLoaded({
          first: initial,
          list: {
            items: [...list.items, ...next.items.filter((item) => !seen.has(key(item)))],
            cursor: next.cursor,
          },
        });
      }
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  return { ...list, more, loading, error };
}

export function BuyerTime({
  value,
  language,
  precise = false,
}: {
  value: string;
  language: string;
  precise?: boolean;
}) {
  const dates = useClientDateTime(language);
  return (
    <time dateTime={value}>
      {precise
        ? dates.format(value)
        : new Intl.DateTimeFormat(language, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            timeZone: dates.timeZone,
          }).format(new Date(value))}
    </time>
  );
}

export function BuyerEmpty({
  icon: EmptyIcon,
  message,
  linkLabel,
}: {
  icon: ComponentType<IconProps>;
  message: string;
  linkLabel: string;
}) {
  return (
    <div className="grid justify-items-center gap-4 rounded-2xl border border-dashed border-border-subtle p-8 text-center">
      <EmptyIcon className="size-6 text-muted-foreground" aria-hidden="true" />
      <p className="text-sm text-muted-foreground">{message}</p>
      <Button
        nativeButton={false}
        render={<Link to="/outlet?type=service" />}
        appearance="outline"
        size="sm"
      >
        {linkLabel}
      </Button>
    </div>
  );
}
