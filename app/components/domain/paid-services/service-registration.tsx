import { useState } from 'react';
import { formatUnits, parseUnits } from 'viem';

import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from '~/components/ui/primitives/number-field';
import { TextArea } from '~/components/ui/primitives/text-area';
import { useUiLanguage } from '~/lib/i18n';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import type {
  RegisterServiceInput,
  ServiceDto,
  ServiceLocale,
} from '~/lib/paid-services/types';

import { ServiceError, ServiceSelect } from './service-ui';
import { serviceText } from './service-widget';
const exampleBinding = {
  schemaVersion: '1.0',
  origin: 'https://seller.example.com',
  operations: {
    execute: {
      method: 'POST',
      pathTemplate: '/generate',
      query: {},
      bodySchema: 'service-run-request/v1',
    },
    status: {
      method: 'GET',
      pathTemplate: '/jobs/{runId}',
      query: {},
      bodySchema: 'none',
    },
  },
  auth: { mode: 'boutlet-signed-execution-token', audience: 'seller:your-service' },
  capabilities: {
    durableIdempotency: true,
    statusByRunId: true,
    resultReplay: true,
    resultProfile: 'boutlet-service-result/v1',
  },
};
const exampleInput = {
  type: 'object',
  additionalProperties: false,
  properties: { request: { type: 'string', title: 'Request', maxLength: 4000 } },
  required: ['request'],
};
export function ServiceRegistration({
  existing,
  configuration,
  onSaved,
}: {
  existing?: ServiceDto;
  configuration?: {
    sellerAddress?: string;
    revenueAnchorPostId?: string;
    providerBinding?: Record<string, unknown>;
  };
  onSaved: (service: ServiceDto) => void;
}) {
  const language = useUiLanguage();
  const copy = serviceCopy(language);
  const [title, setTitle] = useState(
    existing ? serviceText(existing.title, language) : '',
  );
  const [description, setDescription] = useState(
    existing ? serviceText(existing.description, language) : '',
  );
  const [slug, setSlug] = useState(existing?.slug ?? '');
  const [sellerAddress, setSellerAddress] = useState(configuration?.sellerAddress ?? '');
  const [anchor, setAnchor] = useState(configuration?.revenueAnchorPostId ?? '');
  const [price, setPrice] = useState(
    existing?.plans[0]
      ? formatUnits(
          BigInt(existing.plans[0].priceAtomic),
          existing.plans[0].tokenDecimals,
        )
      : '1',
  );
  const [binding, setBinding] = useState(
    JSON.stringify(configuration?.providerBinding ?? exampleBinding, null, 2),
  );
  const [schema, setSchema] = useState(
    JSON.stringify(existing?.inputSchema ?? exampleInput, null, 2),
  );
  const [visibility, setVisibility] = useState(existing?.visibility ?? 'PUBLIC');
  const [embed, setEmbed] = useState(existing?.embedPolicy ?? 'OWNER_ONLY');
  const [trialUser, setTrialUser] = useState(
    existing?.trial.perAccountLifetimeSuccessLimit ?? 0,
  );
  const [trialDaily, setTrialDaily] = useState(
    existing?.trial.globalServiceDailySuccessLimit ?? 0,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function save() {
    if (busy) return;
    setError(false);
    setBusy(true);
    try {
      const providerBinding = JSON.parse(binding);
      const inputSchema = JSON.parse(schema);
      const payload: RegisterServiceInput = {
        slug,
        title: { ...(existing?.title ?? {}), [language as ServiceLocale]: title },
        description: {
          ...(existing?.description ?? {}),
          [language as ServiceLocale]: description,
        },
        visibility,
        embedPolicy: embed,
        sellerAddress,
        revenueAnchorPostId: anchor,
        providerBinding,
        inputSchema,
        priceAtomic: parseUnits(price, 18).toString(),
        refundWindowSeconds: 604800,
        trial: {
          enabled: trialUser > 0 && trialDaily > 0,
          perAccountLifetimeSuccessLimit: trialUser,
          globalServiceDailySuccessLimit: trialDaily,
        },
      };
      const result = await serviceRequest<{ service: ServiceDto }>(
        existing ? `seller/services/${existing.id}/versions` : 'seller/services',
        { body: payload },
      );
      onSaved(result.service);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      className="grid gap-5 rounded-2xl border border-border-subtle p-5"
    >
      <p className="text-sm text-muted-foreground">{copy.sellerNotice}</p>
      <p className="text-sm text-muted-foreground">{copy.revenuePolicy}</p>
      {error && <ServiceError message={copy.failed} />}
      <label className="grid gap-2 text-sm">
        {copy.titleField}
        <Input
          required
          maxLength={160}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label htmlFor="service-slug" className="grid gap-2 text-sm">
        Slug
        <Input
          required
          id="service-slug"
          pattern="[a-z0-9]([a-z0-9]|-){2,63}"
          value={slug}
          onChange={(event) => setSlug(event.target.value)}
          disabled={!!existing}
        />
      </label>
      <label className="grid gap-2 text-sm">
        {copy.description}
        <TextArea
          required
          maxLength={2000}
          rows={4}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      <div className="grid gap-4 t:grid-cols-2">
        <ServiceSelect
          label={copy.visibility}
          value={visibility}
          onChange={(value) => setVisibility(value as typeof visibility)}
          options={[
            { value: 'PUBLIC', label: copy.public },
            { value: 'UNLISTED', label: copy.unlisted },
            { value: 'PRIVATE', label: copy.private },
          ]}
        />
        <ServiceSelect
          label={copy.embed}
          value={embed}
          onChange={(value) => setEmbed(value as typeof embed)}
          options={[
            { value: 'OWNER_ONLY', label: copy.owner },
            { value: 'ALLOWLIST', label: copy.allowedUsers },
            { value: 'PUBLIC', label: copy.anyone },
            { value: 'DISABLED', label: copy.none },
          ]}
        />
      </div>
      <label className="grid gap-2 text-sm">
        {copy.price}
        <Input
          required
          inputMode="decimal"
          pattern="[0-9]+([.][0-9]{1,18})?"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
        />
      </label>
      <label className="grid gap-2 text-sm">
        {language === 'ko'
          ? '판매대금 수령 지갑'
          : language === 'ja'
            ? '売上金の受取ウォレット'
            : 'Seller payout wallet'}
        <Input
          required
          pattern="0x[0-9a-fA-F]{40}"
          value={sellerAddress}
          onChange={(event) => setSellerAddress(event.target.value)}
        />
      </label>
      <label className="grid gap-2 text-sm">
        {language === 'ko'
          ? '큐레이션 수익 기준 포스트 ID'
          : language === 'ja'
            ? 'キュレーション収益の基準となる投稿ID'
            : 'Curation revenue anchor post ID'}
        <Input
          required
          maxLength={64}
          value={anchor}
          onChange={(event) => setAnchor(event.target.value)}
        />
      </label>
      <div className="grid gap-4 t:grid-cols-2">
        {[
          { label: copy.trialUser, value: trialUser, set: setTrialUser },
          { label: copy.trialDaily, value: trialDaily, set: setTrialDaily },
        ].map((field) => (
          <label key={field.label} className="grid gap-2 text-sm">
            {field.label}
            <NumberField
              min={0}
              max={10000}
              step={1}
              value={field.value}
              onValueChange={(value) => field.set(value ?? 0)}
            >
              <NumberFieldGroup>
                <NumberFieldDecrement />
                <NumberFieldInput />
                <NumberFieldIncrement />
              </NumberFieldGroup>
            </NumberField>
          </label>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{copy.trialHint}</p>
      <label className="grid gap-2 text-sm">
        {copy.inputSchema}
        <TextArea
          required
          rows={8}
          className="font-mono text-xs"
          value={schema}
          onChange={(event) => setSchema(event.target.value)}
          spellCheck={false}
        />
      </label>
      <label className="grid gap-2 text-sm">
        {copy.provider}
        <TextArea
          required
          rows={14}
          className="font-mono text-xs"
          value={binding}
          onChange={(event) => setBinding(event.target.value)}
          spellCheck={false}
        />
      </label>
      <p className="text-sm text-muted-foreground">
        {copy.escrow} {copy.refundWindow}
      </p>
      <Button type="submit" disabled={busy}>
        {existing ? copy.newVersion : copy.save}
      </Button>
    </form>
  );
}
