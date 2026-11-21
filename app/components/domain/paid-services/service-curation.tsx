import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { curationCopy } from '~/components/domain/post/curation/curation-copy';
import { useUiLanguage } from '~/lib/i18n';
import { serviceCopy } from '~/lib/paid-services/copy';
import { RevenueCurationPanel } from '~/routes/pages/post/components/post-curation-panel';

import { ServiceSelect } from './service-ui';

export function ServiceCuration({
  serviceId,
  wallets,
}: {
  serviceId: string;
  wallets: { id: string; label: string | null; address: string }[];
}) {
  const language = useUiLanguage();
  const copy = curationCopy(language);
  const [params] = useSearchParams();
  const requestedAddress = params.get('wallet')?.toLowerCase();
  const [selected, setSelected] = useState(
    () =>
      wallets.find((wallet) => wallet.address.toLowerCase() === requestedAddress)?.id ??
      wallets[0]?.id,
  );
  const accountId =
    wallets.find((wallet) => wallet.id === selected)?.id ?? wallets[0]?.id;
  const [busy, setBusy] = useState(false);
  const target = useMemo(() => ({ serviceId }), [serviceId]);
  return (
    <section id="curation" className="scroll-mt-20">
      <h2 className="mb-3 text-lg font-semibold">{serviceCopy(language).curation}</h2>
      {wallets.length > 0 && (
        <div className="max-w-md">
          <ServiceSelect
            label={copy.wallet}
            value={accountId ?? ''}
            disabled={busy || wallets.length === 1}
            options={wallets.map(({ id, label, address }) => ({
              value: id,
              label: label ? `${label} · ${address}` : address,
            }))}
            onChange={setSelected}
          />
        </div>
      )}
      <RevenueCurationPanel
        key={accountId ?? 'public'}
        target={target}
        accountId={accountId}
        onBusyChange={setBusy}
      />
    </section>
  );
}
