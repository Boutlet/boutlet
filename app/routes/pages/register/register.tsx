import { useNavigate } from 'react-router';

import { Button } from '~/components/ui/primitives/button';

// The verified identity is retained by Server for the future registration form.
export default function RegisterPage() {
  const navigate = useNavigate();
  return (
    <section className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-2xl font-bold">회원가입 준비 중</h1>
      <p className="text-sm leading-6 text-muted-foreground">
        회원가입 화면을 준비하고 있어요. 잠시 후 다시 이용해주세요.
      </p>
      <Button appearance="outline" tone="neutral" onClick={() => void navigate(-1)}>
        뒤로가기
      </Button>
    </section>
  );
}
