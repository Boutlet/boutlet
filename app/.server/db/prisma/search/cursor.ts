import { Buffer } from 'node:buffer';

export const base64Encode = (input: string) =>
  Buffer.from(input, 'utf-8').toString('base64url');

export const base64Decode = (input: string) =>
  Buffer.from(input, 'base64url').toString('utf-8');

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (!value || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

const serializeValue = (value: unknown): unknown => {
  if (value instanceof Date) return { $type: 'Date', value: value.getTime() };
  if (typeof value === 'bigint') return { $type: 'BigInt', value: value.toString() };

  if (Array.isArray(value)) return value.map(serializeValue);

  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = serializeValue(v);
    return out;
  }

  if (
    value &&
    typeof value === 'object' &&
    'toString' in value &&
    typeof (value as any).toString === 'function'
  ) {
    return { $type: 'StringLike', value: (value as any).toString() };
  }

  return value;
};

const deserializeValue = (value: any): unknown => {
  if (value && typeof value === 'object') {
    if ('$type' in value) {
      if (value.$type === 'Date') return new Date(value.value);
      if (value.$type === 'BigInt') return BigInt(value.value);
      if (value.$type === 'StringLike') return String(value.value);
    }

    if (Array.isArray(value)) return value.map(deserializeValue);

    const proto = Object.getPrototypeOf(value);
    const isPlain = proto === Object.prototype || proto === null;
    if (isPlain) {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value)) out[k] = deserializeValue(v);
      return out;
    }
  }

  return value;
};

interface CursorEnvelopeV1 {
  v: 1;
  values: Record<string, any>;
}

export const toCursor = (values: Record<string, any>) => {
  const simplified: Record<string, any> = {};

  for (const [k, v] of Object.entries(values)) {
    if (v === undefined) continue;
    simplified[k] = serializeValue(v);
  }

  const payload: CursorEnvelopeV1 = {
    v: 1,
    values: simplified,
  };

  return base64Encode(JSON.stringify(payload));
};

export const parseCursor = <T extends Record<string, any>>(cursor: string): T => {
  const raw = JSON.parse(base64Decode(cursor));

  // backward compatibility:
  // old cursor format = plain object
  if (raw && typeof raw === 'object' && raw.v === 1 && raw.values) {
    return deserializeValue(raw.values) as T;
  }

  return deserializeValue(raw) as T;
};
