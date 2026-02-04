import type { Schema } from 'mongoose';
import mongoose from 'mongoose';

import { env } from '~/.server/lib/utils';
import type { ToJson } from '~/common/types';

declare module 'mongoose' {
  interface Document {
    toJSON(): ToJson<this>;
  }
}

const MONGODB_URI = env('MONGODB_URI');

// * MongoDB 연결 옵션
const connectionOptions = {
  bufferCommands: true,
  authSource: 'admin',
  // replicaSet: 'rs0',
};

// TODO: DB에 따라 enum 설정
export enum MongoDB {
  Warehouse = 'warehouse',
  Social = 'social',
}

// TODO: 기본 DB 설정
const DEFAULT_DB = MongoDB.Warehouse;

// * Mongoose Connections
export const connections = {
  [MongoDB.Warehouse]: mongoose.createConnection(
    `${MONGODB_URI}/${MongoDB.Warehouse}`,
    connectionOptions,
  ),
  [MongoDB.Social]: mongoose.createConnection(
    `${MONGODB_URI}/${MongoDB.Social}`,
    connectionOptions,
  ),
};

// * 모델 생성 함수
export const generateModel = <T>(dbs: MongoDB[], modelName: string, schema: Schema) => {
  const models: Record<MongoDB, mongoose.Model<T> | undefined> = {} as any;
  dbs.forEach((db) => {
    if (!connections[db]) {
      throw new Error(`Connection for ${db} does not exist.`);
    }
    models[db] =
      connections[db].models[modelName] || connections[db].model<T>(modelName, schema);
  });
  const getModel = (db: MongoDB = DEFAULT_DB): mongoose.Model<T> => {
    if (!models[db]) {
      throw new Error(`Model for ${modelName} in ${db} does not exist.`);
    }
    return models[db]!;
  };
  return { ...models, getModel };
};

// * 동적 컬렉션 모델 캐시
const dynamicModelCache = new Map<string, mongoose.Model<any>>();

export const getDynamicCollectionModel = <T>(
  db: MongoDB,
  modelName: string,
  schema: Schema,
  collectionName: string,
): mongoose.Model<T> => {
  const conn = connections[db];
  if (!conn) throw new Error(`Connection for ${db} does not exist.`);
  const cacheKey = `${db}::${modelName}::${collectionName}`;
  const cached = dynamicModelCache.get(cacheKey);
  if (cached) return cached as mongoose.Model<T>;
  const model = conn.model<T>(`${modelName}_${collectionName}`, schema, collectionName);
  dynamicModelCache.set(cacheKey, model as mongoose.Model<any>);
  return model;
};
