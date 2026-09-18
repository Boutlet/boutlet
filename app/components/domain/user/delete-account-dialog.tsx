import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';

import { DeleteIcon } from '~/components/icons';
import {
  AlertDialog,
  AlertDialogContent,
  type AlertDialogContentProps,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogIcon,
  AlertDialogTitle,
} from '~/components/ui/primitives/alert-dialog';
import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getListSession, resetListSession } from '~/lib/lists/list-session';
import { deleteAccount, matchesDeletionHandle } from '~/lib/users/user-account.api';

export function DeleteAccountDialog({
  user,
  open,
  onOpenChange,
  finalFocus,
}: {
  user: { id: string; handle: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  finalFocus?: AlertDialogContentProps['finalFocus'];
}) {
  const client = useQueryClient();
  const viewer = useRootLoaderData()?.user;
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const inputId = useId();
  const helpId = useId();
  const errorId = useId();
  const matches = matchesDeletionHandle(user.handle, confirmation);
  useEffect(() => () => pending.current?.abort(), []);

  const changeOpen = (next: boolean) => {
    if (pending.current) return;
    setConfirmation('');
    setError(null);
    onOpenChange(next);
  };
  const confirm = async () => {
    if (!open || pending.current || !matches) return;
    if (
      viewer?.id !== user.id ||
      viewer.handle !== user.handle ||
      getListSession(client).session?.viewerId !== user.id
    ) {
      setError('로그인 정보가 변경되었어요. 페이지를 새로고침한 뒤 다시 확인해주세요.');
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(user.handle, confirmation, controller.signal);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(
          cause instanceof Error ? cause.message : '회원 탈퇴를 처리하지 못했어요.',
        );
        setBusy(false);
      }
      if (pending.current === controller) pending.current = null;
      return;
    }
    // The account is already deleted. A full navigation loads the signed-out root
    // and avoids retaining the deleted profile or its authenticated loader data.
    try {
      resetListSession(client);
    } finally {
      window.location.replace('/');
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={changeOpen}>
      <AlertDialogContent
        tone="danger"
        size="sm"
        initialFocus={cancel}
        finalFocus={finalFocus}
      >
        <AlertDialogHeader>
          <AlertDialogIcon>
            <DeleteIcon />
          </AlertDialogIcon>
          <AlertDialogHeading>
            <AlertDialogTitle>회원 탈퇴를 진행할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              계정과 작성한 콘텐츠가 삭제되며 복구할 수 없어요. 탈퇴하려면 아래에 현재
              handle을 정확히 입력해주세요.
            </AlertDialogDescription>
          </AlertDialogHeading>
        </AlertDialogHeader>
        <form
          className="mt-5 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void confirm();
          }}
        >
          <label htmlFor={inputId} className="block text-sm font-semibold">
            handle 확인
          </label>
          <p id={helpId} className="text-sm text-muted-foreground">
            @를 제외하고{' '}
            <strong className="break-all text-foreground select-text">
              {user.handle}
            </strong>
            을 입력해주세요. 대소문자와 공백까지 일치해야 해요.
          </p>
          <Input
            id={inputId}
            value={confirmation}
            onChange={(event) => {
              setConfirmation(event.target.value);
              setError(null);
            }}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            disabled={busy}
            aria-describedby={error ? `${helpId} ${errorId}` : helpId}
            aria-invalid={confirmation.length > 0 && !matches}
            placeholder="현재 handle 입력"
          />
          {error && (
            <p id={errorId} role="alert" className="text-sm text-danger-text">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <Button
              ref={cancel}
              type="button"
              appearance="outline"
              tone="neutral"
              disabled={busy}
              onClick={() => changeOpen(false)}
            >
              취소
            </Button>
            <Button
              type="submit"
              tone="danger"
              loading={busy}
              disabled={busy || !matches}
            >
              회원 탈퇴
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
