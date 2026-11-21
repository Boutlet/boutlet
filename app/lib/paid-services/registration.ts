import { parseUnits } from 'viem';

import { serviceInputFields } from './input';
import type { ServiceDto, ServiceLocale } from './types';

export type RegistrationChoices = {
  wallets: { value: string; label: string }[];
};
export type ProviderFields = {
  origin: string;
  execute: string;
  status: string;
  audience: string;
};
export type SellerConfiguration = {
  sellerAddress?: string;
  providerBinding?: Record<string, unknown>;
};
export type ProductFields = {
  title: string;
  description: string;
  price: string;
  wallet: string;
  visibility: ServiceDto['visibility'];
  embed: ServiceDto['embedPolicy'];
  trialUser: number;
  trialDaily: number;
};

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function exampleSchema(locale: ServiceLocale) {
  const label = {
    en: ['Asset', 'Period'],
    ko: ['분석 종목', '분석 기간'],
    ja: ['分析銘柄', '分析期間'],
  }[locale];
  return JSON.stringify(
    {
      type: 'object',
      additionalProperties: false,
      properties: {
        symbol: { type: 'string', title: label[0], maxLength: 40 },
        period: { type: 'string', title: label[1], enum: ['7d', '30d'], maxLength: 3 },
      },
      required: ['symbol'],
    },
    null,
    2,
  );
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

export function readProvider(binding?: Record<string, unknown>): ProviderFields {
  const ops = record(binding?.operations);
  return {
    origin: String(binding?.origin ?? ''),
    execute: String(record(ops.execute).pathTemplate ?? '/runs'),
    status: String(record(ops.status).pathTemplate ?? '/runs/{runId}'),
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

export function validateProduct(p: ProductFields) {
  if (!p.title.trim() || !p.description.trim()) return 'missingInfo';
  if (!/^\d{1,78}(?:\.\d{1,18})?$/.test(p.price)) return 'badPrice';
  const atomic = parseUnits(p.price, 18);
  if (atomic <= 0n || atomic >= 2n ** 256n) return 'badPrice';
  if (!/^0x[0-9a-fA-F]{40}$/.test(p.wallet)) return 'missingPayout';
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
