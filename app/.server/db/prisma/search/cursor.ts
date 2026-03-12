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

  // array 재귀 처리
  if (Array.isArray(value)) return value.map(serializeValue);

  // plain object 재귀 처리 (중첩 BigInt/Date 안전)
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = serializeValue(v);
    return out;
  }

  // prisma Decimal(또는 유사 객체) 대응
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
    // tagged value
    if ('$type' in value) {
      if (value.$type === 'Date') return new Date(value.value);
      if (value.$type === 'BigInt') return BigInt(value.value);
      if (value.$type === 'StringLike') return String(value.value);
    }

    // plain object / array는 재귀 복원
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

export const toCursor = (options: Record<string, any>) => {
  const simplified: Record<string, any> = {};
  for (const [k, v] of Object.entries(options)) {
    if (v === undefined) continue;
    simplified[k] = serializeValue(v);
  }
  return base64Encode(JSON.stringify(simplified));
};

export const parseCursor = <T extends Record<string, any>>(cursor: string): T => {
  const raw = JSON.parse(base64Decode(cursor));
  return deserializeValue(raw) as T;
};
