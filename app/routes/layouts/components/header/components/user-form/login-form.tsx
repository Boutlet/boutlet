import Logo from '~/components/svg/logo.svg?react';
import { Button } from '~/components/ui/button';
import { fetchJson } from '~/lib/utils';

export default function LoginForm() {
  const handleNaverLogin = () => {
    fetchJson('/auth/naver', { method: 'POST' })
      .then((response) => {
        console.log('response', response);
        if (response.redirect) {
          window.location.href = response.redirect;
        }
      })
      .catch((error) => {
        console.error('네이버 로그인 요청 중 오류 발생:', error);
      });
  };

  return (
    <div className="flex flex-col justify-between">
      <div className="flex justify-center">
        <Logo className="h-8 w-auto text-brand t:h-10" />
      </div>
      <div>
        <h1>로그인</h1>
        <Button onClick={handleNaverLogin}>네이버 로그인</Button>
      </div>
      <div>123</div>
    </div>
  );
}
