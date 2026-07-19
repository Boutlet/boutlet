import Logo from '~/components/svg/logo.svg?react';
import useRootLoaderData from '~/hooks/use-root-loader-data';

import EmailLogin from './email-login';
import GoogleLogin from './google-login';
import NaverLogin from './naver-login';

export default function LoginForm() {
  const { t } = useRootLoaderData();

  return (
    <div className="flex flex-col items-center justify-between gap-10">
      <div className="flex flex-col items-center justify-center gap-4">
        <Logo className="h-8 w-auto text-brand t:h-10" />
        <h1 className="text-2xl font-bold">{t.header.login.login}</h1>
      </div>
      <div className="w-[calc(100vw-2rem)] t:w-80">
        <div className="mb-6 text-center text-sm text-muted-foreground">
          <p>{t.header.login.description}</p>
        </div>
        <div className="space-y-4">
          <GoogleLogin />
          <NaverLogin />
        </div>
        <EmailLogin />
      </div>
      <div className="mb-8">
        <p className="text-center text-sm text-muted-foreground">
          {t.header.login.footerDisc}
        </p>
      </div>
    </div>
  );
}
