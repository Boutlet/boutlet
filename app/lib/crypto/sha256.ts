import { getWebCrypto, toArrayBuffer } from './web-crypto';

const textEncoder = new TextEncoder();

export async function sha256Hex(input: string): Promise<string> {
  const digest = await getWebCrypto().subtle.digest(
    'SHA-256',
    toArrayBuffer(textEncoder.encode(input)),
  );

  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}
