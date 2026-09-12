import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  errorDetails,
  errorLogExpiresAt,
  type ErrorLogRecord,
  reportErrorOnce,
  sanitizeErrorLog,
  shouldReportError,
} from './error-log.core';
import { createMongoErrorLogPersistence, upsertErrorLog } from './error-log.mongo';

test('six UTC calendar months clamp month ends and preserve time through leap years', () => {
  for (const [from, to] of [
    ['2023-08-31T23:59:59.123Z', '2024-02-29T23:59:59.123Z'],
    ['2024-08-31T01:02:03.004Z', '2025-02-28T01:02:03.004Z'],
    ['2024-02-29T00:00:00.000Z', '2024-08-29T00:00:00.000Z'],
    ['2026-03-31T00:00:00.000Z', '2026-09-30T00:00:00.000Z'],
  ]) {
    const date = new Date(from);
    assert.equal(errorLogExpiresAt(date).toISOString(), to);
    assert.equal(date.toISOString(), from);
  }
});

test('expected statuses and aborted requests skip persistence, 4xx can opt in', () => {
  for (const status of [200, 302, 400, 401, 404, 429])
    assert.equal(shouldReportError({ status }), false);
  assert.equal(shouldReportError({ status: 400 }, { includeExpectedErrors: true }), true);
  assert.equal(
    shouldReportError(new Response(null, { status: 302 }), {
      includeExpectedErrors: true,
    }),
    false,
  );
  assert.equal(shouldReportError(new Error('aborted'), { aborted: true }), false);
  assert.equal(shouldReportError({ statusCode: 504 }), true);
  assert.equal(
    shouldReportError({ type: 'DataWithResponseInit', init: { status: 400 } }),
    false,
  );
});

test('sanitization keeps code and bounded nested causes, never arbitrary request data', () => {
  const cause = new Error('mongodb://user:pass@localhost/db?token=secret');
  cause.cause = cause;
  const error = Object.assign(
    new AggregateError(
      [cause, new Error('password=private')],
      'Bearer secret person@example.com',
    ),
    { code: 11000, body: 'private' },
  );
  const record = sanitizeErrorLog({
    source: 'server',
    ...errorDetails(error),
    path: '/page?token=secret#fragment',
  });
  assert.equal(record.code, '11000');
  assert.equal(record.path, '/page');
  for (const secret of [
    'user:pass',
    'token=secret',
    'private',
    'person@example.com',
    'Bearer secret',
  ])
    assert.equal(JSON.stringify(record).includes(secret), false);
  assert.ok(record.cause.length <= 4000);
  assert.equal((record as unknown as Record<string, unknown>).body, undefined);
});

test('concurrent handlers share one event but independent errors in one request remain separate', async () => {
  const scope = new WeakMap<object, Promise<void>>();
  const records: ErrorLogRecord[] = [];
  const outputs: ErrorLogRecord[] = [];
  const persist = async (record: ErrorLogRecord) => {
    records.push(record);
  };
  const emit = (record: ErrorLogRecord) => {
    outputs.push(record);
  };
  const error = new Error('database down');
  await Promise.all([
    reportErrorOnce(error, scope, { source: 'server', requestId: 'same' }, persist, emit),
    reportErrorOnce(error, scope, { source: 'server', requestId: 'same' }, persist, emit),
  ]);
  await reportErrorOnce(
    new Error('database down'),
    scope,
    { source: 'server', requestId: 'same' },
    persist,
    emit,
  );
  assert.equal(records.length, 2);
  assert.notEqual(records[0].eventId, records[1].eventId);
  assert.equal(outputs[0], records[0]);
});

test('idempotent upserts preserve initial createdAt and expiry; duplicate-key races succeed', async () => {
  const records = new Map<string, ErrorLogRecord>();
  const collection = {
    updateOne: async (
      filter: { eventId: string },
      update: { $setOnInsert: ErrorLogRecord },
      options: { upsert: boolean },
    ) => {
      assert.equal(options.upsert, true);
      if (!records.has(filter.eventId)) records.set(filter.eventId, update.$setOnInsert);
    },
  };
  const first = sanitizeErrorLog(
    { source: 'server', message: 'failure' },
    new Date('2026-01-01'),
  );
  const retry = sanitizeErrorLog({ ...first }, new Date('2026-02-01'));
  await upsertErrorLog(collection, first, 100);
  await upsertErrorLog(collection, retry, 100);
  assert.equal(records.size, 1);
  assert.equal(
    records.get(first.eventId).expiresAt.toISOString(),
    '2026-07-01T00:00:00.000Z',
  );
  await upsertErrorLog(
    {
      updateOne: async () => {
        throw { code: 11000, keyPattern: { eventId: 1 } };
      },
    },
    first,
    100,
  );
  await assert.rejects(
    upsertErrorLog(
      {
        updateOne: async () => {
          throw { code: 11000, keyPattern: { other: 1 } };
        },
      },
      first,
      100,
    ),
  );
});

test('cold connection is awaited; a delayed import or connection cannot write after deadline', async () => {
  let writes = 0;
  const collection = {
    updateOne: async () => {
      writes++;
    },
  };
  const record = sanitizeErrorLog({ source: 'server', message: 'failure' });
  const db = {
    readyState: 2,
    asPromise: async () => {
      db.readyState = 1;
    },
  };
  await createMongoErrorLogPersistence(async () => ({ db, collection }), 100)(record);
  assert.equal(writes, 1);
  let release: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await assert.rejects(
    createMongoErrorLogPersistence(async () => {
      await delayed;
      return { db, collection };
    }, 10)(record),
    /timed out/,
  );
  release();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(writes, 1);
  const coldDb = {
    readyState: 2,
    asPromise: async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
      coldDb.readyState = 1;
    },
  };
  await assert.rejects(
    createMongoErrorLogPersistence(async () => ({ db: coldDb, collection }), 10)(record),
    /timed out/,
  );
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(writes, 1);
});
