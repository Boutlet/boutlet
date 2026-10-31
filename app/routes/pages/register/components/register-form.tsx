import { Mail } from 'lucide-react';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';

import { ValidityStatus } from '~/common/constants';
import type { RegisterCopy } from '~/components/domain/auth/register-copy';
import Logo from '~/components/svg/logo.svg?react';
import GoogleIcon from '~/components/svg/oauth/google-color.svg?react';
import NaverIcon from '~/components/svg/oauth/naver.svg?react';
import { Markdown } from '~/components/ui/patterns/markdown';
import { Button } from '~/components/ui/primitives/button';
import { Checkbox } from '~/components/ui/primitives/checkbox';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/primitives/dialog';
import {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldValidity,
} from '~/components/ui/primitives/field';
import { toast } from '~/components/ui/primitives/toast';
import { authReturnPath } from '~/lib/auth/auth.api';
import {
  checkHandle,
  HANDLE_NOT_ALLOWED,
  handleFormatError,
  nameError,
  registerAccount,
  RegisterError,
  type RegisterSession,
} from '~/lib/auth/register.api';

function fieldMessage(error: string, messages: Record<string, string>, fallback: string) {
  if (!error) return null;
  if (error === ValidityStatus.UNKNOWN_ERROR) return fallback;
  return messages[error] ?? error;
}

function ProviderNote({
  provider,
  copy,
}: {
  provider: RegisterSession['provider'];
  copy: RegisterCopy['form'];
}) {
  if (provider === 'google') {
    return (
      <>
        <GoogleIcon aria-hidden="true" className="size-4" />
        {copy.withGoogle}
      </>
    );
  }
  if (provider === 'apple') {
    return copy.withApple;
  }
  if (provider === 'naver') {
    return (
      <>
        <NaverIcon aria-hidden="true" className="size-4 text-[#09aa5c]" />
        {copy.withNaver}
      </>
    );
  }
  return (
    <>
      <Mail aria-hidden="true" className="size-4" />
      {copy.withEmail}
    </>
  );
}

function LegalDialog({
  open,
  title,
  content,
  onOpenChange,
}: {
  open: boolean;
  title: string;
  content: string;
  onOpenChange: (open: boolean) => void;
}) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) body.current?.scrollTo({ top: 0 });
  }, [open, content]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" className="max-h-[min(42rem,calc(100dvh-2rem))]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <div
            ref={body}
            className="max-h-[min(32rem,calc(100dvh-8rem))] overflow-y-auto"
          >
            <Markdown content={content} />
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

export function RegisterForm({
  copy,
  registration,
  terms,
  privacy,
  homePath = '/',
}: {
  copy: RegisterCopy;
  registration: RegisterSession;
  terms: { title: string; content: string };
  privacy: { title: string; content: string };
  homePath?: string;
}) {
  const termsId = useId();
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const nameField = useRef<{ validate: () => void } | null>(null);
  const handleField = useRef<{ validate: () => void } | null>(null);
  const nameMessages: Record<string, string> = {
    [ValidityStatus.VALUE_MISSING]: copy.invalid.name.valueMissing,
    [ValidityStatus.TOO_SHORT]: copy.invalid.name.tooShort,
    [ValidityStatus.TOO_LONG]: copy.invalid.name.tooLong,
    [ValidityStatus.START_WITH_LETTER]: copy.invalid.name.mustStartWithLetter,
    [ValidityStatus.PATTERN_MISMATCH]: copy.invalid.name.patternMismatch,
  };
  const handleMessages: Record<string, string> = {
    [ValidityStatus.VALUE_MISSING]: copy.invalid.handle.valueMissing,
    [ValidityStatus.TOO_SHORT]: copy.invalid.handle.tooShort,
    [ValidityStatus.TOO_LONG]: copy.invalid.handle.tooLong,
    [ValidityStatus.START_WITH_LETTER]: copy.invalid.handle.mustStartWithLetter,
    [ValidityStatus.PATTERN_MISMATCH]: copy.invalid.handle.patternMismatch,
    [ValidityStatus.MUST_NOT_CONTAIN_CONSECUTIVE_UNDERSCORES]:
      copy.invalid.handle.mustNotContainConsecutiveUnderscores,
    [ValidityStatus.ALREADY_TAKEN]: copy.invalid.handle.alreadyTaken,
    [HANDLE_NOT_ALLOWED]: copy.toast.notAllowedHandle,
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const displayName = name.trim();
    const handleId = handle.trim().toLowerCase();
    if (!displayName || !handleId) {
      nameField.current?.validate();
      handleField.current?.validate();
      toast.add({ title: copy.toast.mustWrite, tone: 'warning' });
      return;
    }
    if (!agreed) {
      toast.add({ title: copy.toast.mustAcceptTerms, tone: 'warning' });
      return;
    }
    if (nameError(displayName) || handleFormatError(handleId)) {
      nameField.current?.validate();
      handleField.current?.validate();
      toast.add({ title: copy.toast.mustValid, tone: 'warning' });
      return;
    }

    setBusy(true);
    try {
      const availability = await checkHandle(handleId);
      if (availability) {
        handleField.current?.validate();
        toast.add({
          title:
            availability === HANDLE_NOT_ALLOWED
              ? copy.toast.notAllowedHandle
              : copy.toast.mustValid,
          tone: 'warning',
        });
        return;
      }
      const result = await registerAccount({ name: displayName, handle: handleId });
      window.location.assign(authReturnPath(result.redirect, window.location.origin));
    } catch (error) {
      toast.add({
        title:
          error instanceof RegisterError && error.code === 'not-allowed'
            ? copy.toast.notAllowedHandle
            : copy.toast.mustValid,
        tone: 'danger',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex min-h-full w-full flex-2 justify-center bg-background px-6 py-8 t:px-10">
      <div className="flex w-full max-w-120 flex-col justify-start gap-10 pt-2 pb-10 t:justify-center t:gap-12 t:py-16">
        <Link to={homePath} className="d:hidden">
          <Logo aria-hidden="true" className="h-8 w-auto text-brand" />
        </Link>
        <h1 className="text-2xl font-bold tracking-tight t:text-4xl">
          {copy.form.title}
        </h1>
        <form className="flex flex-col gap-7" onSubmit={(event) => void submit(event)}>
          <Field className="max-w-full" name="email">
            <FieldLabel className="text-sm" htmlFor="register-email">
              {copy.form.email}
            </FieldLabel>
            <FieldControl
              controlSize="lg"
              id="register-email"
              name="email"
              type="email"
              value={registration.email}
              disabled
            />
            <FieldDescription className="flex items-center gap-2 text-sm">
              <ProviderNote provider={registration.provider} copy={copy.form} />
            </FieldDescription>
          </Field>

          <Field
            className="max-w-full"
            name="name"
            actionsRef={nameField}
            validate={nameError}
            validationMode="onChange"
            validationDebounceTime={1_500}
          >
            <FieldLabel className="text-sm">{copy.form.displayName}</FieldLabel>
            <FieldControl
              controlSize="lg"
              name="name"
              autoComplete="name"
              value={name}
              disabled={busy}
              onValueChange={setName}
            />
            <FieldValidity>
              {(status) => {
                const message = fieldMessage(
                  status.error,
                  nameMessages,
                  copy.toast.mustValid,
                );
                return message ? <FieldError>{message}</FieldError> : null;
              }}
            </FieldValidity>
            <FieldDescription className="text-sm">
              {copy.form.displayNameDesc}
            </FieldDescription>
          </Field>

          <Field
            className="max-w-full"
            name="handle"
            actionsRef={handleField}
            validate={(value) => checkHandle(value)}
            validationMode="onChange"
            validationDebounceTime={1_500}
          >
            <FieldLabel className="text-sm">
              {copy.form.handle}
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                {copy.form.unique}
              </span>
            </FieldLabel>
            <FieldControl
              controlSize="lg"
              name="handle"
              autoCapitalize="none"
              autoComplete="username"
              spellCheck={false}
              value={handle}
              disabled={busy}
              onValueChange={(value) => setHandle(value.toLowerCase())}
            />
            <FieldValidity>
              {(status) => {
                const message = fieldMessage(
                  status.error,
                  handleMessages,
                  copy.toast.mustValid,
                );
                return message ? <FieldError>{message}</FieldError> : null;
              }}
            </FieldValidity>
            <FieldDescription className="text-sm">
              {copy.form.handleDesc}
            </FieldDescription>
          </Field>

          <div className="mt-3 flex items-start gap-3">
            <Checkbox
              id={termsId}
              checked={agreed}
              disabled={busy}
              onCheckedChange={setAgreed}
            />
            <label htmlFor={termsId} className="text-sm leading-6 select-none">
              {copy.form.agreement.before}
              <button
                type="button"
                className="cursor-pointer text-brand-text underline-offset-3 hover:underline"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setTermsOpen(true);
                }}
              >
                {copy.form.agreement.terms}
              </button>
              {copy.form.agreement.middle}
              <button
                type="button"
                className="cursor-pointer text-brand-text underline-offset-3 hover:underline"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setPrivacyOpen(true);
                }}
              >
                {copy.form.agreement.privacy}
              </button>
              {copy.form.agreement.after}
            </label>
          </div>

          <div className="mt-3 flex justify-end t:justify-start">
            <Button type="submit" size="lg" className="w-40" loading={busy}>
              {copy.form.register}
            </Button>
          </div>
        </form>
      </div>

      <LegalDialog
        open={termsOpen}
        title={terms.title}
        content={terms.content}
        onOpenChange={setTermsOpen}
      />
      <LegalDialog
        open={privacyOpen}
        title={privacy.title}
        content={privacy.content}
        onOpenChange={setPrivacyOpen}
      />
    </section>
  );
}
