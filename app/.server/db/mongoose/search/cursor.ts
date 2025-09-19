import { Schema, Types } from 'mongoose';

import { base64Decode, base64Encode } from './base64';

// * 쿼리 옵션을 cursor로 변환
export const toCursor = (options: Record<string, any>) => {
  const simplifiedOptions = Object.entries(options).reduce((result, [key, value]) => {
    if (typeof value === 'object' && Types.ObjectId.isValid(value)) {
      result[key] = value.toString();
    } else if (value instanceof Date) {
      result[key] = value.getTime();
    } else if (typeof value !== 'object' || value === null) {
      result[key] = value;
    }
    return result;
  }, {});
  return base64Encode(JSON.stringify(simplifiedOptions));
};

// * cursor를 쿼리 옵션으로 변환
export const parseCursor = <T>(cursor: string, schema: Schema<T>) => {
  const options = JSON.parse(base64Decode(cursor));
  Object.entries(options).forEach(([key, value]) => {
    const schemaPath = schema.path(key);
    if (typeof schemaPath === 'object' && schemaPath.instance === 'ObjectID') {
      options[key] = new Types.ObjectId(value as string);
    } else if (typeof schemaPath === 'object' && schemaPath.instance === 'Date') {
      options[key] = new Date(value as number);
    }
  });
  return options;
};
