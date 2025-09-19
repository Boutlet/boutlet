import { createHmac } from 'crypto';

// 쿠키 서명 함수
export const signCookie = (value: string, secret: string): string => {
  const signature = createHmac('sha256', secret).update(value).digest('base64url');
  return `${value}.${signature}`;
};

// 쿠키 서명 검증 함수
export const verifySignedCookie = (
  signedValue: string,
  secret: string,
): string | null => {
  const lastDotIndex = signedValue.lastIndexOf('.');
  if (lastDotIndex === -1) return null;

  const value = signedValue.slice(0, lastDotIndex);
  const signature = signedValue.slice(lastDotIndex + 1);

  const expectedSignature = createHmac('sha256', secret)
    .update(value)
    .digest('base64url');

  // 타이밍 공격 방지를 위한 상수 시간 비교
  if (signature.length !== expectedSignature.length) return null;

  let matches = true;
  for (let i = 0; i < signature.length; i++) {
    if (signature[i] !== expectedSignature[i]) {
      matches = false;
    }
  }

  return matches ? value : null;
};
