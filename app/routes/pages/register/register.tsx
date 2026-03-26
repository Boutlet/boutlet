/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useMemo, useState } from 'react';
import { FaCircleCheck } from 'react-icons/fa6';
import { useLoaderData } from 'react-router';

import {
  registerAction,
  registerLoader,
} from '~/.server/controllers/users/register.controller';
import { ValidityStatus } from '~/common/constants';
import {
  CONTAINS_HANGUL_JAMO_REGEX,
  START_LETTER_REGEX,
  USER_NAME_REGEX,
} from '~/common/regex';
import type { HandledError } from '~/common/types/common.types';
import Logo from '~/components/svg/logo.svg?react';
import Google from '~/components/svg/oauth/google.svg?react';
import Naver from '~/components/svg/oauth/naver.svg?react';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldValidity,
} from '~/components/ui/field';
import Link from '~/components/ui/link';
import MarkDown from '~/components/ui/mark-down';
import { useLanguage } from '~/hooks/use-language';
import { useToast } from '~/hooks/use-toast';
import { safeFetch } from '~/lib/fetch';
import { debounce, formatQuery } from '~/lib/utils';

import TermsDialog from './components/terms-dialog';

export const loader = registerLoader;
export const action = registerAction;

export default function RegisterPage() {
  const { t, registerInfo, termsKo, termsEn, termsJa, privacyKo, privacyEn, privacyJa } =
    useLoaderData<typeof loader>();
  const [language] = useLanguage();

  const [termsOpen, setTermsOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const openDialog = (
    e: React.MouseEvent<HTMLSpanElement>,
    type: 'terms' | 'privacy',
  ) => {
    e.stopPropagation();
    e.preventDefault();
    if (type === 'terms') {
      setTermsOpen(true);
    } else {
      setPrivacyOpen(true);
    }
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
            에 동의합니다.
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
              Privacy Policy.
            </span>
          </>
        );
    }
  }, [language]);
  const TermsContent = useMemo(() => {
    switch (language) {
      case 'ko':
        return termsKo;
      case 'ja':
        return termsJa;
      case 'en':
      default:
        return termsEn;
    }
  }, [language, termsEn, termsJa, termsKo]);
  const PrivacyContent = useMemo(() => {
    switch (language) {
      case 'ko':
        return privacyKo;
      case 'ja':
        return privacyJa;
      case 'en':
      default:
        return privacyEn;
    }
  }, [language, privacyEn, privacyJa, privacyKo]);

  // * 이름 유효성 검사
  const validateName = (name: string) => {
    name = name.trim();
    if (!name) {
      return ValidityStatus.VALUE_MISSING;
    }
    if (name.length < 2) {
      return ValidityStatus.TOO_SHORT;
    }
    if (name.length > 20) {
      return ValidityStatus.TOO_LONG;
    }
    if (START_LETTER_REGEX.test(name) === false) {
      return ValidityStatus.START_WITH_LETTER;
    }
    if (CONTAINS_HANGUL_JAMO_REGEX.test(name)) {
      return ValidityStatus.PATTERN_MISMATCH;
    }
    if (USER_NAME_REGEX.test(name) === false) {
      return ValidityStatus.PATTERN_MISMATCH;
    }
    return null;
  };

  // * 핸들 유효성 검사 (서버사이드 검증)
  const validateHandle = async (handle: string) => {
    handle = handle.trim();
    if (!handle) {
      return ValidityStatus.VALUE_MISSING;
    }
    const query = formatQuery({ handle });
    try {
      const response = await safeFetch<{ available?: boolean }, HandledError>(
        `/auth/register/check-handle?${query}`,
      );
      if (response.ok === false) {
        const message = response.data?.error?.message || ValidityStatus.UNKNOWN_ERROR;
        if (message.startsWith('must NOT have fewer than')) {
          return ValidityStatus.TOO_SHORT;
        } else if (message.startsWith('must NOT have more than')) {
          return ValidityStatus.TOO_LONG;
        } else if (message.startsWith('must match pattern')) {
          return ValidityStatus.PATTERN_MISMATCH;
        }
        return message;
      }
      if (response.data.available === false) {
        return ValidityStatus.ALREADY_TAKEN;
      }
      return null;
    } catch (error: any) {
      console.error(error);
      return ValidityStatus.UNKNOWN_ERROR;
    }
  };

  // * 회원가입
  const toast = useToast();
  const [isFetching, setIsFetching] = useState(false);
  const register = debounce(
    async (data: { name: string; handle: string; agreeTermsAndPrivacy: boolean }) => {
      if (isFetching) return;
      setIsFetching(true);
      safeFetch<{ redirect: string }, HandledError>('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
        .then(({ ok, data, status }) => {
          if (status === 302) {
            const redirect = (data as any)?.redirect || '/';
            return (window.location.href = redirect);
          }
          if (ok === false) {
            const message = data?.error?.message || 'Unknown error';
            if (message === 'this handle is not allowed') {
              return toast.add({
                description: t.toast.notAllowedHandle,
                type: 'error',
              });
            }
            toast.add({
              description: t.toast.mustValid,
              type: 'error',
            });
          }
          toast.add({
            description: 'Unexpected response was received. Please try again.',
            type: 'error',
          });
        })
        .catch((error) => {
          console.error(error);
        })
        .finally(() => {
          setIsFetching(false);
        });
    },
    300,
  );
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get('name') as string;
    const handle = formData.get('handle') as string;
    const termsAccepted = formData.get('terms') === 'on';
    if (!name || !handle) {
      toast.add({
        description: t.toast.mustWrite,
        type: 'warning',
      });
      return;
    }
    if (!termsAccepted) {
      toast.add({
        description: t.toast.mustAcceptTerms,
        type: 'warning',
      });
      return;
    }
    register({ name, handle, agreeTermsAndPrivacy: termsAccepted });
  };

  return (
    <div className="flex h-full w-full">
      {/* 좌측 소개 문구 */}
      <div className="hidden h-full grow justify-center bg-accent/80 d:flex">
        <div className="flex flex-col items-center gap-14 pt-40">
          <Link to={{ pathname: '/' }}>
            <Logo className="h-12 w-auto text-brand" />
          </Link>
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
          <form className="flex grow flex-col gap-7 t:grow-0" onSubmit={handleSubmit}>
            {/* 이메일 (OAuth 이메일 사용) */}
            <Field className="max-w-full">
              <FieldLabel htmlFor="email" className="text-lg">
                {t.registerForm.email}
              </FieldLabel>
              <FieldInput
                type="email"
                id="email"
                name="email"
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

            {/* 이름 */}
            <Field
              className="max-w-full"
              name="name"
              validate={validateName}
              validationMode="onChange"
              validationDebounceTime={1_500}
            >
              <FieldLabel htmlFor="name" className="text-lg">
                {t.registerForm.displayName}
              </FieldLabel>
              <FieldInput
                type="text"
                id="name"
                name="name"
                className="h-12 px-4 text-lg!"
              />
              <FieldValidity>
                {(status) => {
                  switch (status.error) {
                    case ValidityStatus.VALUE_MISSING:
                      return <FieldError>{t.invalid.name.valueMissing}</FieldError>;
                    case ValidityStatus.TOO_SHORT:
                      return <FieldError>{t.invalid.name.tooShort}</FieldError>;
                    case ValidityStatus.TOO_LONG:
                      return <FieldError>{t.invalid.name.tooLong}</FieldError>;
                    case ValidityStatus.PATTERN_MISMATCH:
                      return <FieldError>{t.invalid.name.patternMismatch}</FieldError>;
                    case ValidityStatus.START_WITH_LETTER:
                      return (
                        <FieldError>{t.invalid.name.mustStartWithLetter}</FieldError>
                      );
                    default:
                      return <FieldError>{status.error}</FieldError>;
                  }
                }}
              </FieldValidity>
              <FieldDescription className="text-sm t:text-base">
                {t.registerForm.displayNameDesc}
              </FieldDescription>
            </Field>

            {/* 핸들 */}
            <Field
              className="max-w-full"
              name="handle"
              validate={validateHandle}
              validationMode="onChange"
              validationDebounceTime={1_500}
            >
              <FieldLabel htmlFor="handle" className="text-lg">
                {t.registerForm.handle}
                <span className="ml-2 text-sm text-foreground/80">
                  {t.registerForm.unique}
                </span>
              </FieldLabel>
              <FieldInput
                type="text"
                id="handle"
                name="handle"
                className="h-12 px-4 text-lg!"
              />
              <FieldValidity>
                {(status) => {
                  switch (status.error) {
                    case ValidityStatus.VALUE_MISSING:
                      return <FieldError>{t.invalid.handle.valueMissing}</FieldError>;
                    case ValidityStatus.TOO_SHORT:
                      return <FieldError>{t.invalid.handle.tooShort}</FieldError>;
                    case ValidityStatus.TOO_LONG:
                      return <FieldError>{t.invalid.handle.tooLong}</FieldError>;
                    case ValidityStatus.PATTERN_MISMATCH:
                      return <FieldError>{t.invalid.handle.patternMismatch}</FieldError>;
                    case ValidityStatus.START_WITH_LETTER:
                      return (
                        <FieldError>{t.invalid.handle.mustStartWithLetter}</FieldError>
                      );
                    case ValidityStatus.MUST_NOT_CONTAIN_CONSECUTIVE_UNDERSCORES:
                      return (
                        <FieldError>
                          {t.invalid.handle.mustNotContainConsecutiveUnderscores}
                        </FieldError>
                      );
                    case ValidityStatus.ALREADY_TAKEN:
                      return <FieldError>{t.invalid.handle.alreadyTaken}</FieldError>;
                    default:
                      return <FieldError>{status.error}</FieldError>;
                  }
                }}
              </FieldValidity>
              <FieldDescription className="text-sm t:text-base">
                {t.registerForm.handleDesc}
              </FieldDescription>
            </Field>

            {/* 약관 */}
            <div className="mt-3 flex items-center gap-2">
              <Checkbox id="terms" name="terms" className="size-5" />
              <label htmlFor="terms" className="ml-2 text-base select-none">
                {TermsAndPrivacy}
              </label>
            </div>

            {/* 회원가입 버튼 */}
            <div className="mt-3 flex grow items-end justify-end t:grow-0 t:justify-start">
              <Button
                type="submit"
                size="lg"
                className="w-40 text-base"
                disabled={isFetching}
              >
                {t.registerForm.register}
              </Button>
            </div>
            {/* 사파리 모바일 하단 숨김 방지 */}
            <div className="h-40 shrink-0 sm:hidden" />
          </form>
        </div>
      </div>

      <TermsDialog open={termsOpen} onOpenChange={setTermsOpen}>
        <MarkDown content={TermsContent} />
      </TermsDialog>
      <TermsDialog open={privacyOpen} onOpenChange={setPrivacyOpen}>
        <MarkDown content={PrivacyContent} />
      </TermsDialog>
    </div>
  );
}
