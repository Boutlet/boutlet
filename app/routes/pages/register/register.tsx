/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useMemo, useState } from 'react';
import { FaCircleCheck } from 'react-icons/fa6';
import { type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { registerLoader } from '~/.server/controllers/register.controller';
import { control } from '~/.server/lib/utils';
import Logo from '~/components/svg/logo.svg?react';
import Google from '~/components/svg/oauth/google.svg?react';
import Naver from '~/components/svg/oauth/naver.svg?react';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import { Field, FieldControl, FieldDescription, FieldLabel } from '~/components/ui/field';
import { useLanguage } from '~/hooks/use-language';

import TermsDialog from './components/terms-dialog';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(registerLoader, args);
};

export default function RegisterPage() {
  const { t, registerInfo } = useLoaderData<typeof loader>();
  const [language] = useLanguage();

  const [open, setOpen] = useState(false);
  const [dialogType, setDialogType] = useState<'terms' | 'privacy'>('terms');
  const openDialog = (
    e: React.MouseEvent<HTMLSpanElement>,
    type: 'terms' | 'privacy',
  ) => {
    e.stopPropagation();
    e.preventDefault();
    setDialogType(type);
    setOpen(true);
  };
  const TermsAndPrivacy = useMemo(() => {
    const spanClassName = 'hover:underline underline-offset-3 text-brand cursor-pointer';
    switch (language) {
      case 'ko':
        return (
          <>
            <span className={spanClassName} onClick={(e) => openDialog(e, 'terms')}>
              이용약관
            </span>{' '}
            및{' '}
            <span className={spanClassName} onClick={(e) => openDialog(e, 'privacy')}>
              개인정보처리방침
            </span>
            에 동의합니다
          </>
        );
      case 'ja':
        return (
          <>
            私は、
            <span className={spanClassName} onClick={(e) => openDialog(e, 'terms')}>
              利用規約
            </span>
            と
            <span className={spanClassName} onClick={(e) => openDialog(e, 'privacy')}>
              プライバシーポリシー
            </span>
            に同意します
          </>
        );
      case 'en':
      default:
        return (
          <>
            I agree to the{' '}
            <span className={spanClassName} onClick={(e) => openDialog(e, 'terms')}>
              Terms of Service
            </span>{' '}
            and{' '}
            <span className={spanClassName} onClick={(e) => openDialog(e, 'privacy')}>
              Privacy Policy
            </span>
          </>
        );
    }
  }, [language]);

  return (
    <div className="flex h-full w-full">
      {/* 좌측 소개 문구 */}
      <div className="hidden h-full grow justify-center bg-accent/80 d:flex">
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
      <div className="flex h-auto shrink-0 grow-2 justify-center bg-background t:h-full">
        <div className="flex w-[calc(100dvw-3rem)] flex-col justify-start gap-10 pt-8 pb-10 t:w-120 t:justify-center t:gap-12 t:pt-10 t:pb-30">
          <h1 className="text-2xl font-bold tracking-tight t:text-4xl">
            {t.registerForm.title}
          </h1>
          <form className="flex grow flex-col gap-7 t:grow-0">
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
              <FieldDescription className="flex items-center gap-2 text-sm t:text-base">
                {registerInfo.oauth === 'google' && (
                  <>
                    <Google className="size-4" />
                    {t.registerForm.withGoogle}
                  </>
                )}
                {registerInfo.oauth === 'naver' && (
                  <>
                    <Naver className="size-4" />
                    {t.registerForm.withNaver}
                  </>
                )}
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
              <FieldDescription className="text-sm t:text-base">
                {t.registerForm.displayNameDesc}
              </FieldDescription>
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
              <FieldDescription className="text-sm t:text-base">
                {t.registerForm.handleDesc}
              </FieldDescription>
            </Field>
            <div className="mt-3 flex items-center gap-2">
              <Checkbox id="terms" name="terms" className="size-5" />
              <label htmlFor="terms" className="ml-2 text-base select-none">
                {TermsAndPrivacy}
              </label>
            </div>
            <div className="mt-3 flex grow items-end justify-end t:grow-0 t:justify-start">
              <Button type="submit" size="lg" className="w-40 text-base">
                {t.registerForm.register}
              </Button>
            </div>
          </form>
        </div>
      </div>

      <TermsDialog open={open} onOpenChange={setOpen} type={dialogType} />
    </div>
  );
}
