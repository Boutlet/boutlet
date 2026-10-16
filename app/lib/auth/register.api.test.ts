import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';

import { ValidityStatus } from '~/common/constants';

import {
  checkHandle,
  HANDLE_NOT_ALLOWED,
  handleFormatError,
  mapHandleError,
  nameError,
  registerAccount,
  RegisterError,
} from './register.api';

afterEach(() => mock.restoreAll());

const response = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

test('name rejects missing, length, starting character, jamo, and symbols', () => {
  assert.equal(nameError(''), ValidityStatus.VALUE_MISSING);
  assert.equal(nameError(' 가 '), ValidityStatus.TOO_SHORT);
  assert.equal(nameError('가'.repeat(21)), ValidityStatus.TOO_LONG);
  assert.equal(nameError('1name'), ValidityStatus.START_WITH_LETTER);
  assert.equal(nameError('ㄱ가'), ValidityStatus.PATTERN_MISMATCH);
  assert.equal(nameError('이름!'), ValidityStatus.PATTERN_MISMATCH);
  assert.equal(nameError(' 바울 '), null);
  for (const name of [' First Last ', '김 하람', '山田 太郎'])
    assert.equal(nameError(name), null);
  for (const name of ['First  Last', 'First\tLast', 'First\nLast'])
    assert.equal(nameError(name), ValidityStatus.PATTERN_MISMATCH);
});

test('handle format rejects length, case start, underscores, and symbols before the network', () => {
  assert.equal(handleFormatError(''), ValidityStatus.VALUE_MISSING);
  assert.equal(handleFormatError('ab'), ValidityStatus.TOO_SHORT);
  assert.equal(handleFormatError('a'.repeat(21)), ValidityStatus.TOO_LONG);
  assert.equal(handleFormatError('1bout'), ValidityStatus.START_WITH_LETTER);
  assert.equal(
    handleFormatError('bo__ut'),
    ValidityStatus.MUST_NOT_CONTAIN_CONSECUTIVE_UNDERSCORES,
  );
  assert.equal(handleFormatError('bo-ut'), ValidityStatus.PATTERN_MISMATCH);
  assert.equal(handleFormatError(' BoUt '), null);
});

test('handle server messages map onto field error codes', () => {
  assert.equal(
    mapHandleError('querystring/handle must NOT have fewer than 3 characters'),
    ValidityStatus.TOO_SHORT,
  );
  assert.equal(
    mapHandleError('querystring/handle must NOT have more than 20 characters'),
    ValidityStatus.TOO_LONG,
  );
  assert.equal(
    mapHandleError('querystring/handle must match pattern "^[a-z0-9_]+$"'),
    ValidityStatus.PATTERN_MISMATCH,
  );
  assert.equal(
    mapHandleError(ValidityStatus.START_WITH_LETTER),
    ValidityStatus.START_WITH_LETTER,
  );
  assert.equal(mapHandleError(HANDLE_NOT_ALLOWED), HANDLE_NOT_ALLOWED);
  assert.equal(mapHandleError(null), ValidityStatus.UNKNOWN_ERROR);
});

test('handle check sends the normalized id and reports availability', async () => {
  mock.method(globalThis, 'fetch', async (path: string, options: RequestInit) => {
    assert.equal(path, '/auth/register/check-handle?handle=bout_let');
    assert.equal(options.method, 'GET');
    assert.equal(options.credentials, 'include');
    assert.equal(options.cache, 'no-store');
    return response({ available: true });
  });
  assert.equal(await checkHandle(' Bout_Let '), null);

  mock.restoreAll();
  mock.method(globalThis, 'fetch', async () => response({ available: false }));
  assert.equal(await checkHandle('bout'), ValidityStatus.ALREADY_TAKEN);

  mock.restoreAll();
  mock.method(globalThis, 'fetch', async () =>
    response({ error: { message: 'must match pattern' } }, 400),
  );
  assert.equal(await checkHandle('bout'), ValidityStatus.PATTERN_MISMATCH);
  assert.equal(await checkHandle('a'), ValidityStatus.TOO_SHORT);
});

test('registration posts the trimmed profile and keeps only a redirect string', async () => {
  mock.method(globalThis, 'fetch', async (path: string, options: RequestInit) => {
    assert.equal(path, '/auth/register');
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'include');
    assert.deepEqual(JSON.parse(String(options.body)), {
      name: '바울',
      handle: 'bout',
      agreeTermsAndPrivacy: true,
    });
    return response({ redirect: '/posts/welcome' });
  });
  assert.deepEqual(await registerAccount({ name: ' 바울 ', handle: 'Bout' }), {
    redirect: '/posts/welcome',
  });

  mock.restoreAll();
  mock.method(globalThis, 'fetch', async () =>
    response({ error: { message: HANDLE_NOT_ALLOWED } }, 400),
  );
  await assert.rejects(
    registerAccount({ name: '바울', handle: 'admin' }),
    (error: unknown) => error instanceof RegisterError && error.code === 'not-allowed',
  );

  mock.restoreAll();
  mock.method(globalThis, 'fetch', async () => response({ ok: true }));
  await assert.rejects(
    registerAccount({ name: '바울', handle: 'bout' }),
    (error: unknown) => error instanceof RegisterError && error.code === 'invalid',
  );
});
