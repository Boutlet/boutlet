import { getWebCrypto, toArrayBuffer } from './web-crypto';

const AES_KEY_BYTES = 32;
const AES_IV_BYTES = 16;
const OPENSSL_SALT_BYTES = 8;
const OPENSSL_PREFIX = new TextEncoder().encode('Salted__');
const textEncoder = new TextEncoder();

const MD5_SHIFT_AMOUNTS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20,
  5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
] as const;

const MD5_CONSTANTS = Array.from({ length: 64 }, (_, index) =>
  Math.floor(Math.abs(Math.sin(index + 1)) * 0x1_0000_0000),
);

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function rotateLeft(value: number, shift: number): number {
  return ((value << shift) | (value >>> (32 - shift))) >>> 0;
}

/** CryptoJS passphrase 모드의 EVP_BytesToKey 호환을 위한 MD5 구현. */
function md5(input: Uint8Array): Uint8Array {
  const paddedLength = Math.ceil((input.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(input);
  padded[input.length] = 0x80;

  const bitLength = input.length * 8;
  const paddedView = new DataView(padded.buffer);
  paddedView.setUint32(paddedLength - 8, bitLength >>> 0, true);
  paddedView.setUint32(paddedLength - 4, Math.floor(bitLength / 0x1_0000_0000), true);

  let stateA = 0x67452301;
  let stateB = 0xefcdab89;
  let stateC = 0x98badcfe;
  let stateD = 0x10325476;

  for (let offset = 0; offset < paddedLength; offset += 64) {
    const words = Array.from({ length: 16 }, (_, index) =>
      paddedView.getUint32(offset + index * 4, true),
    );
    let a = stateA;
    let b = stateB;
    let c = stateC;
    let d = stateD;

    for (let index = 0; index < 64; index += 1) {
      let mixed: number;
      let wordIndex: number;

      if (index < 16) {
        mixed = (b & c) | (~b & d);
        wordIndex = index;
      } else if (index < 32) {
        mixed = (d & b) | (~d & c);
        wordIndex = (5 * index + 1) % 16;
      } else if (index < 48) {
        mixed = b ^ c ^ d;
        wordIndex = (3 * index + 5) % 16;
      } else {
        mixed = c ^ (b | ~d);
        wordIndex = (7 * index) % 16;
      }

      const previousD = d;
      d = c;
      c = b;
      const sum = (a + mixed + MD5_CONSTANTS[index]! + words[wordIndex]!) >>> 0;
      b = (b + rotateLeft(sum, MD5_SHIFT_AMOUNTS[index]!)) >>> 0;
      a = previousD;
    }

    stateA = (stateA + a) >>> 0;
    stateB = (stateB + b) >>> 0;
    stateC = (stateC + c) >>> 0;
    stateD = (stateD + d) >>> 0;
  }

  const digest = new Uint8Array(16);
  const digestView = new DataView(digest.buffer);
  digestView.setUint32(0, stateA, true);
  digestView.setUint32(4, stateB, true);
  digestView.setUint32(8, stateC, true);
  digestView.setUint32(12, stateD, true);
  return digest;
}

function deriveCryptoJsKeyAndIv(passphrase: string, salt: Uint8Array) {
  const passphraseBytes = textEncoder.encode(passphrase);
  let derived: Uint8Array = new Uint8Array();
  let block: Uint8Array = new Uint8Array();

  while (derived.length < AES_KEY_BYTES + AES_IV_BYTES) {
    block = md5(concatBytes(block, passphraseBytes, salt));
    derived = concatBytes(derived, block);
  }

  return {
    key: derived.slice(0, AES_KEY_BYTES),
    iv: derived.slice(AES_KEY_BYTES, AES_KEY_BYTES + AES_IV_BYTES),
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return globalThis.btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const normalized = value.replace(/\s/g, '');
  if (!normalized || normalized.length % 4 !== 0) {
    throw new Error('Invalid Base64 ciphertext');
  }

  const binary = globalThis.atob(normalized);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function hasOpenSslPrefix(bytes: Uint8Array): boolean {
  return OPENSSL_PREFIX.every((byte, index) => bytes[index] === byte);
}

/**
 * CryptoJS AES.encrypt(text, passphrase)와 호환되는 암호문을 만든다.
 *
 * 기존 데이터 호환을 위해 OpenSSL salted AES-256-CBC 형식을 유지한다.
 * 신규 보안 설계에는 인증 암호인 AES-GCM을 사용해야 한다.
 */
export async function aesEncrypt(plainText: string, passphrase: string): Promise<string> {
  const webCrypto = getWebCrypto();
  const salt = webCrypto.getRandomValues(new Uint8Array(OPENSSL_SALT_BYTES));
  const { key, iv } = deriveCryptoJsKeyAndIv(passphrase, salt);
  const cryptoKey = await webCrypto.subtle.importKey(
    'raw',
    toArrayBuffer(key),
    { name: 'AES-CBC' },
    false,
    ['encrypt'],
  );
  const encrypted = await webCrypto.subtle.encrypt(
    { name: 'AES-CBC', iv: toArrayBuffer(iv) },
    cryptoKey,
    toArrayBuffer(textEncoder.encode(plainText)),
  );

  return bytesToBase64(concatBytes(OPENSSL_PREFIX, salt, new Uint8Array(encrypted)));
}

/** CryptoJS/OpenSSL salted AES-256-CBC 암호문을 복호화한다. */
export async function aesDecrypt(
  cipherBase64: string,
  passphrase: string,
): Promise<string> {
  try {
    const encoded = base64ToBytes(cipherBase64);
    if (
      encoded.length <= OPENSSL_PREFIX.length + OPENSSL_SALT_BYTES ||
      !hasOpenSslPrefix(encoded)
    ) {
      throw new Error('Unsupported ciphertext format');
    }

    const saltStart = OPENSSL_PREFIX.length;
    const salt = encoded.slice(saltStart, saltStart + OPENSSL_SALT_BYTES);
    const ciphertext = encoded.slice(saltStart + OPENSSL_SALT_BYTES);
    const { key, iv } = deriveCryptoJsKeyAndIv(passphrase, salt);
    const webCrypto = getWebCrypto();
    const cryptoKey = await webCrypto.subtle.importKey(
      'raw',
      toArrayBuffer(key),
      { name: 'AES-CBC' },
      false,
      ['decrypt'],
    );
    const decrypted = await webCrypto.subtle.decrypt(
      { name: 'AES-CBC', iv: toArrayBuffer(iv) },
      cryptoKey,
      toArrayBuffer(ciphertext),
    );
    const plainText = new TextDecoder('utf-8', { fatal: true }).decode(decrypted);
    if (!plainText) throw new Error('Empty plaintext');
    return plainText;
  } catch {
    throw new Error('Decryption failed');
  }
}
