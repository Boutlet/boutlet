import { AES, enc } from 'crypto-js';

export function aesEncrypt(plainText: string, passphrase: string): string {
  // 기본값: AES-256-CBC + PKCS7, salt 자동 포함. 출력: Base64
  const cipher = AES.encrypt(plainText, passphrase);
  return cipher.toString(); // Base64 문자열
}

export function aesDecrypt(cipherBase64: string, passphrase: string): string {
  const bytes = AES.decrypt(cipherBase64, passphrase);
  const plain = bytes.toString(enc.Utf8);
  if (!plain) throw new Error('Decryption failed');
  return plain;
}
