import { useMemo } from 'react';
import { FaCircleCheck } from 'react-icons/fa6';
import { type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { registerLoader } from '~/.server/controllers/register.controller';
import { control } from '~/.server/lib/utils';
import Logo from '~/components/svg/logo.svg?react';
import Naver from '~/components/svg/oauth/naver.svg?react';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import { Field, FieldControl, FieldDescription, FieldLabel } from '~/components/ui/field';
import { useLanguage } from '~/hooks/use-language';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(registerLoader, args);
};

export default function RegisterPage() {
  const { t, registerInfo } = useLoaderData<typeof loader>();
  const [language] = useLanguage();
  const TermsAndPrivacy = useMemo(() => {
    switch (language) {
      case 'ko':
        return (
          <>
            <span>이용약관</span> 및 <span>개인정보처리방침</span>에 동의합니다
          </>
        );
      case 'ja':
        return (
          <>
            私は、<span>利用規約</span>と<span>プライバシーポリシー</span>に同意します
          </>
        );
      case 'en':
      default:
        return (
          <>
            I agree to the <span>Terms of Service</span> and <span>Privacy Policy</span>
          </>
        );
    }
  }, [language]);

  return (
    <div className="flex h-full w-full">
      {/* 좌측 소개 문구 */}
      <div className="flex h-full grow justify-center bg-accent/80">
        <div className="flex flex-col items-center gap-14 pt-40">
          <Logo className="h-12 w-auto text-brand" />
          <div className="flex flex-col items-center gap-4">
            <h2 className="text-4xl font-bold tracking-tight">{t.intro.title}</h2>
            <p className="text-xl tracking-tight text-foreground/70">
              {t.intro.description}
            </p>
          </div>
          <div className="space-y-6">
            <h3 className="flex items-center gap-3 text-lg font-medium tracking-tight text-foreground/90">
              <FaCircleCheck className="size-6" />
              {t.intro.features[0]}
            </h3>
            <h3 className="flex items-center gap-3 text-lg font-medium tracking-tight text-foreground/90">
              <FaCircleCheck className="size-6" />
              {t.intro.features[1]}
            </h3>
            <h3 className="flex items-center gap-3 text-lg font-medium tracking-tight text-foreground/90">
              <FaCircleCheck className="size-6" />
              {t.intro.features[2]}
            </h3>
          </div>
        </div>
      </div>

      {/* 우측 회원가입 폼 */}
      <div className="flex h-full grow-2 justify-center bg-background">
        <div className="flex w-120 flex-col justify-center gap-12 pt-10 pb-30">
          <h1 className="text-4xl font-bold tracking-tight">{t.registerForm.title}</h1>
          <form className="flex flex-col gap-7">
            <Field className="max-w-full">
              <FieldLabel htmlFor="email" className="text-lg">
                {t.registerForm.email}
              </FieldLabel>
              <FieldControl
                type="email"
                id="email"
                name="email"
                placeholder=""
                value={registerInfo.email}
                className="h-12 px-4 text-lg!"
                disabled
              />
              <FieldDescription className="flex items-center gap-2">
                <Naver className="size-4" />
                {t.registerForm.withNaver}
              </FieldDescription>
            </Field>
            <Field className="max-w-full">
              <FieldLabel htmlFor="displayName" className="text-lg">
                {t.registerForm.displayName}
              </FieldLabel>
              <FieldControl
                type="text"
                id="displayName"
                name="displayName"
                className="h-12 px-4 text-lg!"
                placeholder=""
              />
              <FieldDescription>{t.registerForm.displayNameDesc}</FieldDescription>
            </Field>
            <Field className="max-w-full">
              <FieldLabel htmlFor="handle" className="text-lg">
                {t.registerForm.handle}
                <span className="ml-2 text-sm text-foreground/80">
                  {t.registerForm.unique}
                </span>
              </FieldLabel>
              <FieldControl
                type="text"
                id="handle"
                name="handle"
                className="h-12 px-4 text-lg!"
                placeholder=""
              />
              <FieldDescription>{t.registerForm.handleDesc}</FieldDescription>
            </Field>
            <div className="mt-3 flex items-center gap-2">
              <Checkbox id="terms" name="terms" className="size-5" />
              <label htmlFor="terms" className="ml-2 text-base select-none">
                {TermsAndPrivacy}
              </label>
            </div>
            <div className="mt-3">
              <Button type="submit" size="lg" className="w-40 text-base">
                {t.registerForm.register}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
