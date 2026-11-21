import { ArrowLeft, PackageOpen } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { Button } from '~/components/ui/primitives/button';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { serviceRequest } from '~/lib/paid-services/client';

export type ServicePage<T> = { items: T[]; cursor: string | null };

export function useBuyerPages<T extends { id: string }>(
  path: 'service-orders' | 'service-results',
  initial: ServicePage<T>,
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
        query: new URLSearchParams({ cursor: list.cursor }),
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        const seen = new Set(list.items.map((item) => item.id));
        setLoaded({
          first: initial,
          list: {
            items: [...list.items, ...next.items.filter((item) => !seen.has(item.id))],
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

export function BuyerBack({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {label}
    </Link>
  );
}

export function BuyerEmpty({
  message,
  linkLabel,
}: {
  message: string;
  linkLabel: string;
}) {
  return (
    <div className="grid justify-items-center gap-4 rounded-2xl border border-dashed border-border-subtle p-8 text-center">
      <PackageOpen className="size-6 text-muted-foreground" aria-hidden="true" />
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
