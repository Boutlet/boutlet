import { formatUnits, parseUnits } from 'viem';

import type { DeliveryDeadlineUnit } from './delivery';
import { SERVICE_INPUT_FIELD_ORDER, serviceInputFields } from './input';
import type { SellerServiceVersion } from './seller-workspace';
import type {
  RegistrationPaymentAsset,
  ServiceDto,
  ServiceLocale,
  ServiceTextI18n,
} from './types';

export type RegistrationChoices = {
  wallets: { value: string; label: string | null; isPrimary: boolean }[];
  paymentAssets: RegistrationPaymentAsset[];
};
export type RegistrationPrice = { assetId: string; amount: string };
export const registrationAssetId = (
  asset: Pick<RegistrationPaymentAsset, 'chainId' | 'tokenAddress'>,
) => `${asset.chainId}:${asset.tokenAddress.toLowerCase()}`;

export function defaultRegistrationWallet(
  wallets: RegistrationChoices['wallets'],
  savedWallet?: string,
) {
  return (
    wallets.find((wallet) => wallet.value.toLowerCase() === savedWallet?.toLowerCase())
      ?.value ??
    wallets.find((wallet) => wallet.isPrimary)?.value ??
    wallets[0]?.value ??
    ''
  );
}

export function initialRegistrationPrices(
  assets: RegistrationPaymentAsset[],
  existing?: Pick<ServiceDto, 'plans'>,
): RegistrationPrice[] {
  if (existing?.plans.length) {
    return existing.plans.map((plan) => ({
      assetId: registrationAssetId(plan),
      amount: formatUnits(BigInt(plan.priceAtomic), plan.tokenDecimals),
    }));
  }
  return assets.length ? [{ assetId: registrationAssetId(assets[0]), amount: '1' }] : [];
}
export type ProviderFields = {
  workspaceDelivery?: boolean;
  origin: string;
  execute: string;
  status: string;
  audience: string;
};
export type SellerConfiguration = Partial<
  Pick<SellerServiceVersion, 'sellerAddress' | 'providerBinding' | 'executionPolicy'>
>;
export type ProductFields = {
  deliveryDeadlineSeconds?: number;
  deliveryDeadlineUnit?: DeliveryDeadlineUnit;
  postCompletionRefundPolicy?: string;
  title: string;
  description: string;
  deliverables: string;
  prices: RegistrationPrice[];
  wallet: string;
  visibility: ServiceDto['visibility'];
  embed: Exclude<ServiceDto['embedPolicy'], 'ALLOWLIST'>;
  trialUser: number;
  trialDaily: number;
};

const serviceLocales = ['en', 'ko', 'ja'] as const;
type ExistingServiceText = Pick<ServiceDto, 'i18n' | 'title' | 'description'>;

export function registrationEmbedPolicy(
  policy?: ServiceDto['embedPolicy'],
): ProductFields['embed'] {
  return policy === 'PUBLIC' || policy === 'DISABLED' ? policy : 'OWNER_ONLY';
}

export function serviceRegistrationSource(
  existing: ExistingServiceText | undefined,
  locale: ServiceLocale,
) {
  if (!existing) return { title: '', description: '', sourceLocale: locale };
  const title = existing.i18n?.title ?? existing.title;
  const description = existing.i18n?.description ?? existing.description;
  const sourceLocale =
    existing.i18n?.sourceLocale ??
    [locale, ...serviceLocales].find((lang) => title[lang] && description[lang]) ??
    serviceLocales.find((lang) => title[lang] || description[lang]) ??
    locale;
  return {
    title: title[sourceLocale] ?? '',
    description: description[sourceLocale] ?? '',
    sourceLocale,
  };
}

function registrationSourceLocale(text: string, fallback: ServiceLocale): ServiceLocale {
  const hasHangul = /\p{Script=Hangul}/u.test(text);
  const hasKana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text);
  if (hasHangul && hasKana) return fallback;
  if (hasHangul) return 'ko';
  if (hasKana || /\p{Script=Han}/u.test(text)) return 'ja';
  return /\p{Script=Latin}/u.test(text) ? 'en' : fallback;
}

export function serviceRegistrationText(
  titleInput: string,
  descriptionInput: string,
  locale: ServiceLocale,
  existing?: ExistingServiceText,
  deliverablesInput?: string,
  refundPolicyInput?: string,
): ServiceTextI18n {
  const title = titleInput.trim();
  const description = descriptionInput.trim();
  const original = serviceRegistrationSource(existing, locale);
  const sameTitle = title === original.title;
  const sameDescription = description === original.description;
  const sourceLocale =
    existing && (sameTitle || sameDescription)
      ? original.sourceLocale
      : registrationSourceLocale(`${title} ${description}`, original.sourceLocale);
  const deliverables = deliverablesInput?.trim();
  const originalDeliverables = existing?.i18n?.deliverables;
  return {
    sourceLocale,
    ...(refundPolicyInput !== undefined && {
      postCompletionRefundPolicy:
        existing?.i18n?.postCompletionRefundPolicy?.[sourceLocale] ===
          refundPolicyInput.trim() && sourceLocale === original.sourceLocale
          ? existing.i18n.postCompletionRefundPolicy
          : refundPolicyInput.trim()
            ? { [sourceLocale]: refundPolicyInput.trim() }
            : null,
    }),
    ...(deliverables !== undefined && {
      deliverables:
        originalDeliverables &&
        original.sourceLocale === sourceLocale &&
        deliverables === originalDeliverables[sourceLocale]
          ? { ...originalDeliverables }
          : { [sourceLocale]: deliverables },
    }),
    title:
      existing && sameTitle
        ? { ...(existing.i18n?.title ?? existing.title) }
        : { [sourceLocale]: title },
    description:
      existing && sameDescription
        ? { ...(existing.i18n?.description ?? existing.description) }
        : { [sourceLocale]: description },
  };
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function exampleSchema(locale: ServiceLocale) {
  const fields = {
    en: {
      symbol: {
        title: 'Asset',
        description: 'Enter the asset symbol, such as BTC or ETH.',
      },
      period: {
        title: 'Period',
        description: 'Choose 7d for the past 7 days or 30d for the past 30 days.',
      },
    },
    ko: {
      symbol: {
        title: '분석 종목',
        description:
          '분석할 종목의 심볼을 입력하세요. 예를 들어 BTC 또는 ETH를 입력할 수 있어요.',
      },
      period: {
        title: '분석 기간',
        description: '최근 7일을 분석하려면 7d, 최근 30일은 30d를 선택하세요.',
      },
    },
    ja: {
      symbol: {
        title: '分析銘柄',
        description: '分析する銘柄のシンボルを入力してください。例はBTCやETHです。',
      },
      period: {
        title: '分析期間',
        description: '直近7日間を分析するには7d、直近30日間なら30dを選んでください。',
      },
    },
  }[locale];
  return JSON.stringify(
    {
      type: 'object',
      additionalProperties: false,
      properties: {
        symbol: { type: 'string', ...fields.symbol, maxLength: 40 },
        period: { type: 'string', ...fields.period, enum: ['7d', '30d'], maxLength: 3 },
      },
      required: ['symbol'],
    },
    null,
    2,
  );
}

export function editableServiceSchema(schema: Record<string, unknown>): string {
  try {
    const fields = serviceInputFields(schema);
    const editable = { ...schema };
    delete editable[SERVICE_INPUT_FIELD_ORDER];
    editable.properties = Object.fromEntries(
      fields.map(({ name, field }) => [name, field]),
    );
    return JSON.stringify(editable, null, 2);
  } catch {
    // Keep unsupported stored schemas available for the seller to fix.
    return JSON.stringify(schema, null, 2);
  }
}

/** Accept the profile supported by both the registration API and the buyer form. */
export function previewSchema(text: string): {
  schema?: Record<string, unknown>;
  issue?: 'invalidJson' | 'schemaFields' | 'schemaString' | 'requiredFields';
} {
  let schema: Record<string, unknown>;
  try {
    schema = record(JSON.parse(text));
  } catch {
    return { issue: 'invalidJson' };
  }
  if (
    schema.additionalProperties !== false ||
    !Object.keys(schema).every((k) =>
      [
        'type',
        'properties',
        'required',
        'additionalProperties',
        SERVICE_INPUT_FIELD_ORDER,
        'title',
        'description',
      ].includes(k),
    )
  )
    return { issue: 'schemaFields' };
  try {
    const fields = serviceInputFields(schema);
    if (fields.length > 20) return { issue: 'schemaFields' };
    for (const { name, field } of fields) {
      if (
        ['constructor', 'prototype'].includes(name) ||
        !Object.keys(field).every((k) =>
          [
            'type',
            'title',
            'description',
            'enum',
            'x-boutlet-control',
            'minLength',
            'maxLength',
            'minimum',
            'maximum',
            'default',
          ].includes(k),
        ) ||
        [field.title, field.description].some(
          (x) => x !== undefined && typeof x !== 'string',
        ) ||
        [field.minimum, field.maximum].some(
          (x) => x !== undefined && !Number.isFinite(x),
        ) ||
        (field.minimum !== undefined &&
          field.maximum !== undefined &&
          field.minimum > field.maximum) ||
        (field.enum !== undefined &&
          (!Array.isArray(field.enum) ||
            field.type !== 'string' ||
            field.enum.length < 1 ||
            field.enum.length > 30))
      )
        return { issue: 'schemaFields' };
      if (
        field.type === 'string' &&
        (!Number.isSafeInteger(field.maxLength) ||
          field.maxLength! < 1 ||
          field.maxLength! > 10000 ||
          (field.minLength !== undefined &&
            (!Number.isSafeInteger(field.minLength) ||
              field.minLength < 0 ||
              field.minLength > field.maxLength!)))
      )
        return { issue: 'schemaString' };
    }
    if (
      schema.required !== undefined &&
      (!Array.isArray(schema.required) ||
        schema.required.some(
          (k) => typeof k !== 'string' || !Object.hasOwn(record(schema.properties), k),
        ))
    )
      return { issue: 'requiredFields' };
  } catch {
    return { issue: 'schemaFields' };
  }
  return { schema };
}

export function readProvider(
  binding?: Record<string, unknown>,
  { defaultPaths = true }: { defaultPaths?: boolean } = {},
): ProviderFields {
  const ops = record(binding?.operations);
  return {
    ...(record(binding?.capabilities).workspaceDelivery === true && {
      workspaceDelivery: true,
    }),
    origin: String(binding?.origin ?? ''),
    execute: String(record(ops.execute).pathTemplate ?? (defaultPaths ? '/runs' : '')),
    status: String(
      record(ops.status).pathTemplate ?? (defaultPaths ? '/runs/{runId}' : ''),
    ),
    audience: String(record(binding?.auth).audience ?? ''),
  };
}

export function buildProvider(
  fields: ProviderFields,
  original: Record<string, unknown> = {},
) {
  const ops = record(original.operations);
  return {
    ...original,
    schemaVersion: '1.0',
    origin: fields.origin.trim().replace(/\/$/, ''),
    operations: {
      ...ops,
      execute: {
        method: 'POST',
        query: {},
        bodySchema: 'service-run-request/v1',
        ...record(ops.execute),
        pathTemplate: fields.execute.trim(),
      },
      status: {
        method: 'GET',
        query: {},
        bodySchema: 'none',
        ...record(ops.status),
        pathTemplate: fields.status.trim(),
      },
    },
    auth: { mode: 'boutlet-signed-execution-token', audience: fields.audience.trim() },
    capabilities: {
      workspaceDelivery: true,
      durableIdempotency: true,
      statusByRunId: true,
      resultReplay: true,
      resultProfile: 'boutlet-service-result/v1',
    },
  };
}

export function validateProvider(binding: Record<string, unknown>) {
  const f = readProvider(binding);
  try {
    const u = new URL(f.origin);
    if (
      !/^https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::443)?$/.test(f.origin) ||
      f.origin.length > 253 ||
      /^(localhost|.*\.(?:localhost|local|internal)|\d+\.\d+\.\d+\.\d+)$/.test(u.hostname)
    )
      return 'badOrigin';
  } catch {
    return 'badOrigin';
  }
  const path =
    /^\/(?:(?:[A-Za-z0-9._~-]+|\{(?:runId|serviceId|serviceVersionId)\})(?:\/(?:[A-Za-z0-9._~-]+|\{(?:runId|serviceId|serviceVersionId)\}))*\/?)?$/;
  if (
    [f.execute, f.status].some(
      (p) =>
        !path.test(p) ||
        p.length > 1024 ||
        p.includes('..') ||
        p.split('/').includes('.'),
    )
  )
    return 'badPath';
  const status = record(record(binding.operations).status);
  if (
    !f.status.includes('{runId}') &&
    !Object.values(record(status.query)).some((v) => record(v).source === 'runId')
  )
    return 'badStatus';
  if (!/^seller:[A-Za-z0-9_-]{1,80}$/.test(f.audience)) return 'badAudience';
  return null;
}

export { isPriceInput as isRegistrationPriceInput } from '~/lib/numbers/price-input';

export function buildRegistrationPaymentOptions(
  prices: RegistrationPrice[],
  assets: RegistrationPaymentAsset[],
) {
  if (
    !prices.length ||
    new Set(prices.map(({ assetId }) => assetId)).size !== prices.length
  )
    return null;
  const paymentOptions = [];
  for (const { assetId, amount } of prices) {
    const asset = assets.find((item) => registrationAssetId(item) === assetId);
    if (!asset || !/^\d{1,78}(?:\.\d{1,3})?$/.test(amount)) return null;
    const precision = amount.split('.')[1]?.length ?? 0;
    if (precision > asset.tokenDecimals) return null;
    const atomic = parseUnits(amount, asset.tokenDecimals);
    if (atomic <= 0n || atomic >= 2n ** 256n) return null;
    paymentOptions.push({
      chainId: asset.chainId,
      tokenAddress: asset.tokenAddress,
      priceAtomic: atomic.toString(),
    });
  }
  return paymentOptions;
}

export const registrationTextLimits = {
  description: 200,
  deliverables: 500,
  refundPolicy: 200,
} as const;

export function validateProduct(p: ProductFields, choices: RegistrationChoices) {
  if (!p.title.trim() || !p.description.trim()) return 'missingInfo';
  if (p.description.length > registrationTextLimits.description)
    return 'descriptionTooLong';
  if (!p.deliverables.trim()) return 'missingDeliverables';
  if (p.deliverables.length > registrationTextLimits.deliverables)
    return 'deliverablesTooLong';
  if ((p.postCompletionRefundPolicy?.length ?? 0) > registrationTextLimits.refundPolicy)
    return 'refundPolicyTooLong';
  if (!choices.paymentAssets.length) return 'noPaymentAssets';
  if (!buildRegistrationPaymentOptions(p.prices, choices.paymentAssets))
    return 'badPrice';
  if (
    !choices.wallets.some(({ value }) => value.toLowerCase() === p.wallet.toLowerCase())
  )
    return 'missingPayout';
  if (
    (p.trialUser === 0) !== (p.trialDaily === 0) ||
    !Number.isInteger(p.trialUser) ||
    !Number.isInteger(p.trialDaily) ||
    p.trialUser < 0 ||
    p.trialDaily < 0 ||
    p.trialUser > 100 ||
    p.trialDaily > 1000
  )
    return 'badTrial';
  return null;
}
