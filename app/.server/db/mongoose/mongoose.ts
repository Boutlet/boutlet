/* eslint-disable @typescript-eslint/ban-types */
/* eslint-disable no-var */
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
  Stage = 'stage',
}

// TODO: 기본 DB 설정
const DEFAULT_DB = MongoDB.Warehouse;

// * Mongoose Connections
export const connections = {
  [MongoDB.Warehouse]: mongoose.createConnection(
    `${MONGODB_URI}/${MongoDB.Warehouse}`,
    connectionOptions,
  ),
  [MongoDB.Stage]: mongoose.createConnection(
    `${MONGODB_URI}/${MongoDB.Stage}`,
    connectionOptions,
  ),
};

// * 모델 생성 함수
export const generateModel = <T>(dbs: MongoDB[], modelName: string, schema: Schema) => {
  const models: { [key in MongoDB]?: mongoose.Model<T> } & {
    getModel?: (db?: MongoDB) => mongoose.Model<T, {}, {}, {}, T, any>;
  } = {};
  dbs.forEach((db) => {
    if (!connections[db]) {
      throw new Error(`Connection for ${db} does not exist.`);
    }
    models[db] =
      connections[db].models[modelName] || connections[db].model<T>(modelName, schema);
  });
  models.getModel = (db: MongoDB = DEFAULT_DB) => {
    if (!models[db]) {
      throw new Error(`Model for ${modelName} in ${db} does not exist.`);
    }
    return models[db];
  };
  return models;
};

// * ObjectId를 숫자형으로 변환하는 함수
export const objectIdToNumber = (objectId: string) => {
  const timestamp = parseInt(objectId.substring(0, 8), 16);
  const sequence = parseInt(objectId.substring(18, 24), 16);
  return timestamp * 1000000 + sequence;
};
