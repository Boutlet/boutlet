/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { aesDecrypt, aesEncrypt } from './aes';
import { sha256Hex } from './sha256';

describe('Web Crypto compatibility', () => {
  it('matches the standard SHA-256 vector', async () => {
    assert.equal(
      await sha256Hex('abc'),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('decrypts an existing CryptoJS/OpenSSL salted AES ciphertext', async () => {
    assert.equal(
      await aesDecrypt(
        'U2FsdGVkX1+iX5Ey7GqLND5UFUoV0b7rUJ2eEvHkYqA=',
        'Secret Passphrase',
      ),
      'Message',
    );
  });

  it('round-trips UTF-8 text with a newly generated salt', async () => {
    const plainText = 'Boutlet 한글 🔐';
    const encrypted = await aesEncrypt(plainText, 'test-passphrase');

    assert.match(encrypted, /^U2FsdGVkX1/);
    assert.equal(await aesDecrypt(encrypted, 'test-passphrase'), plainText);
  });

  it('rejects an incorrect passphrase', async () => {
    const encrypted = await aesEncrypt('secret', 'correct-passphrase');
    await assert.rejects(
      aesDecrypt(encrypted, 'incorrect-passphrase'),
      /Decryption failed/,
    );
  });
});
