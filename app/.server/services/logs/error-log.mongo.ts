import type { ErrorLogPersistence, ErrorLogRecord } from './error-log.core';
import { errorProperty, withErrorLogDeadline } from './error-log.core';

// Native collection writes bypass defaults; the normalized record already owns
// createdAt/expiresAt. $setOnInsert preserves both dates on every retry.
export async function upsertErrorLog(
  collection: {
    updateOne: (filter: object, update: object, options: object) => Promise<unknown>;
  },
  record: ErrorLogRecord,
  timeoutMS: number,
): Promise<void> {
  try {
    await collection.updateOne(
      { eventId: record.eventId },
      { $setOnInsert: record },
      { upsert: true, timeoutMS },
    );
  } catch (error) {
    // A concurrent upsert can lose the unique-index race; the event is saved.
    if (
      errorProperty(error, 'code') !== 11000 ||
      !errorProperty(errorProperty(error, 'keyPattern'), 'eventId')
    )
      throw error;
  }
}

// The deadline includes lazy module loading and initial connection readiness.
// A timed-out import/connection must not start a late write after the deadline.
export function createMongoErrorLogPersistence(
  loadModel: () => Promise<{
    db: { readyState: number; asPromise: () => Promise<unknown> };
    collection: Parameters<typeof upsertErrorLog>[0];
  }>,
  timeoutMs = 1500,
): ErrorLogPersistence {
  return async (record) => {
    const deadline = Date.now() + timeoutMs;
    await withErrorLogDeadline(
      (async () => {
        const model = await loadModel();
        if (Date.now() >= deadline) throw new Error('Diagnostic operation timed out');
        if (model.db.readyState === 2) await model.db.asPromise();
        if (model.db.readyState !== 1) throw new Error('ErrorLog MongoDB unavailable');
        const remaining = deadline - Date.now();
        if (remaining <= 0) throw new Error('Diagnostic operation timed out');
        await upsertErrorLog(model.collection, record, remaining);
      })(),
      timeoutMs,
    );
  };
}

export const persistErrorLog = createMongoErrorLogPersistence(async () => {
  const { ErrorLogModel: getModel } =
    await import('../../db/mongoose/models/logs/error-log.js');
  return getModel();
});
