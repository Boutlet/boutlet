import type { ConnectionOptions } from 'bullmq';
import { Queue } from 'bullmq';

import { RedisClientOf, RedisDB } from '~/.server/db/redis/redis';

const isDev = process.env.NODE_ENV !== 'production';

export interface StreamPayload {
  topic: string;
  data: any;
}

const QUEUE_NAME = 'stream';
const redis = RedisClientOf(RedisDB.SERVER_BULL);
const queue = new Queue(QUEUE_NAME, { connection: redis as ConnectionOptions });

export const addQueue = async (payload: StreamPayload) => {
  await queue.add(payload.topic, payload, {
    removeOnComplete: 1000,
    removeOnFail: 1000,
  });

  if (isDev) {
    console.info(`✔️ 스트림 큐에 작업 추가: ${payload.topic}`);
  }
};
