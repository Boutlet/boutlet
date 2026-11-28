import { useMemo, useRef, useState } from 'react';

import { type loginApi, LoginForm } from '~/components/domain/auth/login-form';
import { Button } from '~/components/ui/primitives/button';
import { AuthError } from '~/lib/auth/auth.api';

import { StorySection } from '../../components/component-preview';

export function LoginStory() {
  const [scenario, setScenario] = useState('existing');
  const [sequence, setSequence] = useState(0);
  const [result, setResult] = useState('');
  const [verifications, setVerifications] = useState(0);
  const attempts = useRef(0);
  const api = useMemo<typeof loginApi>(
    () => ({
      async sendEmailCode({ email }) {
        if (scenario === 'limited') throw new AuthError('EMAIL_CODE_RATE_LIMITED', 3);
        if (scenario === 'timeout') throw new AuthError('AUTH_REQUEST_TIMEOUT');
        if (scenario === 'invalid-response') throw new AuthError('AUTH_INVALID_RESPONSE');
        attempts.current = 0;
        return {
          ok: true,
          mode: 'code',
          email: email.trim().toLowerCase(),
          requestId: 'a'.repeat(43),
          expiresIn: scenario === 'expired' ? 3 : 180,
          resendAfter: 3,
        };
      },
      async verifyEmailCode({ code }) {
        setVerifications((count) => count + 1);
        attempts.current += 1;
        if (code !== '000007')
          throw new AuthError(
            attempts.current >= 5 ? 'EMAIL_CODE_LOCKED' : 'EMAIL_CODE_INVALID',
          );
        return { redirect: scenario === 'new' ? '/register' : '/posts/preview' };
      },
      async startOAuth() {
        throw new AuthError('AUTH_REQUEST_FAILED');
      },
    }),
    [scenario],
  );
  return (
    <StorySection
      title="이메일 인증 코드 로그인"
      description="외부 메일·계정·세션을 변경하지 않는 미리보기입니다. 테스트 코드: 000007. 재전송 대기는 3초입니다."
    >
      <div className="mb-6 flex flex-wrap gap-2">
        {['existing', 'new', 'expired', 'limited', 'timeout', 'invalid-response'].map(
          (mode) => (
            <Button
              key={mode}
              size="sm"
              appearance={scenario === mode ? 'solid' : 'outline'}
              onClick={() => {
                setScenario(mode);
                setSequence((value) => value + 1);
                setResult('');
                setVerifications(0);
              }}
            >
              {mode}
            </Button>
          ),
        )}
      </div>
      <div className="mx-auto max-w-sm rounded-xl border border-border bg-surface p-5">
        <LoginForm
          key={sequence}
          language="ko"
          api={api}
          onAuthenticated={async (path) => {
            setResult(path);
          }}
        />
      </div>
      <p role="status" className="mt-4 text-center text-sm">
        인증 요청 {verifications}회 · 결과 {result || '대기 중'}
      </p>
    </StorySection>
  );
}
