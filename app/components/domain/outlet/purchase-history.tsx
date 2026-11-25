import { ChevronRight, LockKeyhole, Package, ReceiptText } from 'lucide-react';
import { Link } from 'react-router';

import {
  type ServicePage,
  useBuyerPages,
} from '~/components/domain/paid-services/buyer-history';
import { ServiceError, ServiceShell } from '~/components/domain/paid-services/service-ui';
import { serviceText } from '~/components/domain/paid-services/service-widget';
import { paywallNetworkLabel } from '~/components/domain/post/paywall/paywall-reader-copy';
import { Button } from '~/components/ui/primitives/button';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { useUiTranslation } from '~/lib/i18n';
import {
  purchaseAmount,
  purchaseCopy,
  type PurchaseDto,
  purchaseGroups,
  purchaseNetwork,
  purchasePath,
} from '~/lib/outlet/purchases';

export function PurchaseKindBadge({
  kind,
  language,
}: {
  kind: PurchaseDto['kind'];
  language: string;
}) {
  const copy = purchaseCopy(language),
    service = kind === 'services',
    Icon = service ? Package : LockKeyhole;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${service ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300' : 'bg-brand-soft text-brand-text'}`}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {service ? copy.service : copy.section}
    </span>
  );
}
export function PurchaseHistory({
  initial,
  language,
}: {
  initial: ServicePage<PurchaseDto>;
  language: string;
}) {
  const copy = purchaseCopy(language),
    ui = useUiTranslation();
  const list = useBuyerPages('outlet/purchases', initial);
  const { timeZone } = useClientDateTime(language);
  const groups = purchaseGroups(list.items, language, timeZone);
  const dateFormat = new Intl.DateTimeFormat(language, {
    month: 'short',
    day: 'numeric',
    timeZone,
  });
  const timeFormat = new Intl.DateTimeFormat(language, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  });
  return (
    <ServiceShell title={copy.title}>
      <p className="text-sm text-muted-foreground">{copy.intro}</p>
      {groups.map(([month, items], index) => (
        <section key={month} className="space-y-3" aria-label={month}>
          <header className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">
              {month}
              {(!list.cursor || index < groups.length - 1) && (
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {copy.count(items.length)}
                </span>
              )}
            </h2>
            {index === 0 && (
              <span className="text-xs text-muted-foreground">{copy.newest}</span>
            )}
          </header>
          <ul className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface">
            {items.map((purchase) => (
              <li key={`${purchase.kind}:${purchase.id}`}>
                <Link
                  to={purchasePath(purchase)}
                  className="hover:bg-surface-hover grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-5 sm:grid-cols-[4.5rem_minmax(0,1fr)_auto_1rem] sm:gap-x-5 sm:px-6"
                >
                  <time
                    className="col-span-2 flex gap-2 text-xs text-muted-foreground tabular-nums sm:col-span-1 sm:grid sm:gap-1"
                    dateTime={purchase.paidAt}
                  >
                    <span>{dateFormat.format(new Date(purchase.paidAt))}</span>
                    <span>{timeFormat.format(new Date(purchase.paidAt))}</span>
                  </time>
                  <span className="grid min-w-0 justify-items-start gap-2">
                    <PurchaseKindBadge kind={purchase.kind} language={language} />
                    <strong className="line-clamp-2 text-sm sm:text-base">
                      {serviceText(purchase.title ?? {}, language) ||
                        copy.unavailableTitle}
                      {purchase.requestSymbol && ` · ${purchase.requestSymbol}`}
                    </strong>
                    <span className="text-xs text-muted-foreground">
                      {purchase.sellerName && `${purchase.sellerName} · `}
                      {paywallNetworkLabel(purchaseNetwork(purchase), ui)}
                    </span>
                  </span>
                  <span className="grid shrink-0 justify-items-end gap-1.5">
                    <strong className="text-sm tabular-nums sm:text-base">
                      {purchaseAmount(purchase)} {purchase.tokenSymbol}
                    </strong>
                    <span
                      className={`text-xs ${purchase.status === 'PAID' ? 'text-brand-text' : 'text-muted-foreground'}`}
                    >
                      {copy.status[purchase.status]}
                    </span>
                  </span>
                  <ChevronRight
                    className="hidden size-4 text-muted-foreground sm:block"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!list.items.length && (
        <div className="grid justify-items-center gap-4 rounded-2xl border border-dashed border-border-subtle p-8 text-center">
          <ReceiptText className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">{copy.empty}</p>
          <Button
            nativeButton={false}
            render={<Link to="/outlet" />}
            appearance="outline"
            size="sm"
          >
            {copy.browse}
          </Button>
        </div>
      )}
      {list.error && <ServiceError message={copy.failed} />}
      {list.cursor && (
        <Button
          appearance="outline"
          disabled={list.loading}
          onClick={() => void list.more()}
        >
          {list.loading ? copy.loading : copy.more}
        </Button>
      )}
    </ServiceShell>
  );
}
