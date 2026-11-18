import { useEffect, useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import { Checkbox } from '~/components/ui/primitives/checkbox';
import { Input } from '~/components/ui/primitives/input';
import { useUiLanguage } from '~/lib/i18n';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';

import { ServiceError, ServiceSelect } from './service-ui';

type Permission = {
  granteeUserId: string;
  capability: 'EMBED' | 'CONSUME';
  revokedAt: string | null;
};
export function ServicePermissions({ serviceId }: { serviceId: string }) {
  const copy = serviceCopy(useUiLanguage());
  const [items, setItems] = useState<Permission[]>([]);
  const [granteeUserId, setGranteeUserId] = useState('');
  const [capability, setCapability] = useState<'EMBED' | 'CONSUME'>('EMBED');
  const [enabled, setEnabled] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const path = `seller/services/${serviceId}/permissions`;
  useEffect(() => {
    const controller = new AbortController();
    void serviceRequest<{ items: Permission[] }>(path, { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) setItems(response.items);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [path]);
  async function save() {
    setBusy(true);
    setError(false);
    setSaved(false);
    try {
      await serviceRequest(path, {
        body: { granteeUserId: granteeUserId.trim(), capability, enabled },
      });
      const response = await serviceRequest<{ items: Permission[] }>(path);
      setItems(response.items);
      setSaved(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4 rounded-2xl border border-border-subtle p-5">
      <h2 className="text-lg font-semibold">{copy.permissions}</h2>
      {error && <ServiceError message={copy.failed} />}
      {saved && (
        <p role="status" className="text-sm text-brand-text">
          {copy.permissionSaved}
        </p>
      )}
      <form
        className="grid gap-4 t:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="grid gap-2 text-sm">
          {copy.grantee}
          <Input
            required
            maxLength={64}
            value={granteeUserId}
            onChange={(event) => setGranteeUserId(event.target.value)}
          />
        </label>
        <ServiceSelect
          label={copy.permissions}
          value={capability}
          onChange={(value) => setCapability(value as typeof capability)}
          options={[
            { value: 'EMBED', label: copy.embed },
            { value: 'CONSUME', label: copy.consume },
          ]}
        />
        <label className="flex items-center gap-3 text-sm">
          <Checkbox checked={enabled} onCheckedChange={setEnabled} />
          {copy.permissionEnabled}
        </label>
        <Button type="submit" disabled={busy}>
          {copy.save}
        </Button>
      </form>
      <ul className="space-y-2 text-sm">
        {items.map((item) => (
          <li
            key={`${item.capability}:${item.granteeUserId}`}
            className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2"
          >
            <span className="break-all">
              {item.granteeUserId} ·{' '}
              {item.capability === 'EMBED' ? copy.embed : copy.consume} ·{' '}
              {item.revokedAt ? copy.none : copy.permissionEnabled}
            </span>
            <Button
              size="sm"
              appearance="ghost"
              onClick={() => {
                setGranteeUserId(item.granteeUserId);
                setCapability(item.capability);
                setEnabled(!item.revokedAt);
                setSaved(false);
              }}
            >
              {copy.edit}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
