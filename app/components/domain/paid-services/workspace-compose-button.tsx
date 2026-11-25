import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { ComposeIcon } from '~/components/icons';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '~/components/ui/primitives/alert-dialog';
import { Button } from '~/components/ui/primitives/button';
import { uiLanguage } from '~/lib/i18n/translate';
import { ServiceApiError, serviceRequest } from '~/lib/paid-services/client';

const labels = {
  ko: {
    write: '결과물로 글쓰기',
    confirm: '기존 초안을 교체할까요?',
    description: '기존 초안의 내용이 삭제되고 이 결과물로 교체돼요.',
    cancel: '취소',
    replace: '덮어쓰고 글쓰기',
    failed: '초안을 열지 못했어요. 다시 시도해 주세요.',
    changed: '다른 곳에서 초안이 변경됐어요. 교체할 초안을 다시 확인해 주세요.',
  },
  en: {
    write: 'Write from result',
    confirm: 'Replace your existing draft?',
    description:
      'This will delete the contents of your existing draft and replace them with this result.',
    cancel: 'Cancel',
    replace: 'Replace and write',
    failed: 'Couldn’t open your draft. Please try again.',
    changed: 'Your draft changed elsewhere. Check the draft before replacing it.',
  },
  ja: {
    write: '成果物から投稿を作成',
    confirm: '既存の下書きを置き換えますか？',
    description: '既存の下書きの内容が削除され、この成果物に置き換わります。',
    cancel: 'キャンセル',
    replace: '置き換えて編集',
    failed: '下書きを開けませんでした。もう一度お試しください。',
    changed:
      '別の画面で下書きが変更されました。置き換える下書きをもう一度ご確認ください。',
  },
};
interface Draft {
  id: string;
  updatedAt: string;
  title: string | null;
}
type Response = { postId: string } | { confirm: Draft };

export function WorkspaceComposeButton({
  workspaceId,
  language,
}: {
  workspaceId: string;
  language: string;
}) {
  const t = labels[uiLanguage(language)];
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), [workspaceId]);

  async function openEditor(expected: Draft | null) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError('');
    setBusy(true);
    try {
      const response = await serviceRequest<Response>(
        'service-workspaces/' + workspaceId + '/compose-draft',
        {
          body: {
            expected: expected && { id: expected.id, updatedAt: expected.updatedAt },
          },
          signal: controller.signal,
        },
      );
      if (controller.signal.aborted) return;
      if ('confirm' in response) {
        setDraft(response.confirm);
        if (expected) setError(t.changed);
      } else {
        await navigate('/compose?draftId=' + encodeURIComponent(response.postId));
      }
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (cause instanceof ServiceApiError && cause.code === 'WORKSPACE_DRAFT_CHANGED') {
        setDraft(null);
        setError(t.changed);
      } else {
        setError(t.failed);
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        if (!controller.signal.aborted) setBusy(false);
      }
    }
  }

  return (
    <>
      <Button
        size="sm"
        type="button"
        disabled={busy}
        loading={busy && !draft}
        onClick={() => void openEditor(null)}
      >
        <ComposeIcon aria-hidden className="size-4" />
        {t.write}
      </Button>
      {!draft && error && (
        <span role="alert" className="text-sm text-danger-text">
          {error}
        </span>
      )}
      <AlertDialog
        open={!!draft}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setDraft(null);
            setError('');
          }
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogTitle>{t.confirm}</AlertDialogTitle>
          <AlertDialogDescription>{t.description}</AlertDialogDescription>
          {draft && (
            <p className="text-sm text-muted-foreground">
              {draft.title && (
                <strong className="line-clamp-2 block">{draft.title}</strong>
              )}
              <time dateTime={draft.updatedAt}>
                {new Intl.DateTimeFormat(uiLanguage(language), {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }).format(new Date(draft.updatedAt))}
              </time>
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger-text">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogClose appearance="outline" tone="neutral" disabled={busy}>
              {t.cancel}
            </AlertDialogClose>
            <Button
              type="button"
              disabled={busy}
              loading={busy}
              onClick={() => draft && void openEditor(draft)}
            >
              {t.replace}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
