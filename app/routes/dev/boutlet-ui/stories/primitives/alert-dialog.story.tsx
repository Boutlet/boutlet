import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { LogOutIcon, PencilIcon, ShieldAlertIcon, Trash2Icon } from 'lucide-react';
import { useId, useState } from 'react';

import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogIcon,
  AlertDialogPopup,
  type AlertDialogPopupProps,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
  alertDialogVariants,
  AlertDialogViewport,
  createAlertDialogHandle,
} from '~/components/ui/primitives/alert-dialog';
import { Button } from '~/components/ui/primitives/button';
import { TextArea } from '~/components/ui/primitives/text-area';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type AlertDialogAppearance = NonNullable<AlertDialogPopupProps['appearance']>;
type AlertDialogSize = NonNullable<AlertDialogPopupProps['size']>;
type AlertDialogTone = NonNullable<AlertDialogPopupProps['tone']>;

type SessionPayload = {
  device: string;
  location: string;
};

const sessionDialogHandle = createAlertDialogHandle<SessionPayload>();
const nestedDialogStyles = alertDialogVariants({
  appearance: 'raised',
  size: 'md',
  tone: 'brand',
});

const appearanceOptions = [
  { label: '입체 배경', value: 'raised' },
  { label: '옅은 배경', value: 'soft' },
] as const satisfies readonly {
  label: string;
  value: AlertDialogAppearance;
}[];

const toneOptions = [
  { label: '중립', value: 'neutral' },
  { label: '브랜드', value: 'brand' },
  { label: '성공', value: 'success' },
  { label: '위험', value: 'danger' },
] as const satisfies readonly { label: string; value: AlertDialogTone }[];

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: AlertDialogSize }[];

const sessions = [
  { id: 'macbook', device: 'MacBook Pro', location: '대한민국 서울' },
  { id: 'iphone', device: 'iPhone 17 Pro', location: '대한민국 부산' },
] as const;

export function AlertDialogStory() {
  const nestedDialogTitleId = useId();
  const [appearance, setAppearance] = useState<AlertDialogAppearance>('raised');
  const [size, setSize] = useState<AlertDialogSize>('md');
  const [tone, setTone] = useState<AlertDialogTone>('danger');
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('초안이 작성 중입니다');
  const [editorOpen, setEditorOpen] = useState(false);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [noteValue, setNoteValue] = useState('4분기 포트폴리오 자산 배분 검토');
  const [nestedStatus, setNestedStatus] = useState('메모 초안이 작성 중입니다');
  const [sessionStatus, setSessionStatus] = useState('선택한 세션이 없습니다');

  return (
    <>
      <StorySection
        title="되돌릴 수 없는 작업 확인"
        description="첫 번째 버튼에 안전한 선택지를 배치해 기본 키보드 포커스가 해당 버튼에 놓입니다. 배경을 클릭해도 확인 창은 닫히지 않습니다."
      >
        <StoryControls>
          <StorySelectControl<AlertDialogAppearance>
            label="표현 방식"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<AlertDialogTone>
            label="색상"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<AlertDialogSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <AlertDialog
              open={open}
              onOpenChange={(nextOpen, details) => {
                setOpen(nextOpen);
                setStatus(`${nextOpen ? '열림' : '닫힘'} · ${details.reason}`);
              }}
            >
              <AlertDialogTrigger appearance="soft" tone="danger">
                <Trash2Icon aria-hidden="true" />
                초안 삭제
              </AlertDialogTrigger>

              <AlertDialogContent appearance={appearance} size={size} tone={tone}>
                <AlertDialogHeader>
                  <AlertDialogIcon>
                    <Trash2Icon />
                  </AlertDialogIcon>
                  <AlertDialogHeading>
                    <AlertDialogTitle>이 초안을 삭제할까요?</AlertDialogTitle>
                    <AlertDialogDescription>
                      아직 게시하지 않은 변경 내용이 영구적으로 삭제됩니다. 삭제한 내용은
                      복구할 수 없습니다.
                    </AlertDialogDescription>
                  </AlertDialogHeading>
                </AlertDialogHeader>

                <AlertDialogFooter>
                  <AlertDialogClose appearance="outline" tone="neutral">
                    초안 유지
                  </AlertDialogClose>
                  <AlertDialogClose
                    appearance="solid"
                    tone="danger"
                    onClick={() => setStatus('초안을 삭제했습니다')}
                  >
                    초안 삭제
                  </AlertDialogClose>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <span className="text-xs font-semibold text-muted-foreground">{status}</span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="중첩된 닫기 확인 창"
        description="저장하지 않은 내용이 있는 Dialog를 닫으면 그 위에 Alert Dialog가 열립니다. 중첩 상태는 Base UI의 --nested-dialogs와 data-nested-dialog-open으로 처리합니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <BaseDialog.Root
              open={editorOpen}
              onOpenChange={(nextOpen) => {
                if (!nextOpen && noteValue.trim()) {
                  setConfirmationOpen(true);
                  return;
                }

                setNoteValue('');
                setEditorOpen(nextOpen);
              }}
            >
              <BaseDialog.Trigger render={<Button appearance="soft" tone="brand" />}>
                <PencilIcon aria-hidden="true" />
                포트폴리오 메모 편집
              </BaseDialog.Trigger>

              <BaseDialog.Portal>
                <BaseDialog.Backdrop
                  data-slot="nested-dialog-backdrop"
                  className={nestedDialogStyles.backdrop()}
                />
                <BaseDialog.Viewport
                  data-slot="nested-dialog-viewport"
                  className={nestedDialogStyles.viewport()}
                >
                  <BaseDialog.Popup
                    data-slot="nested-dialog-popup"
                    className={nestedDialogStyles.popup({ className: 'gap-5' })}
                  >
                    <div className="space-y-1.5">
                      <BaseDialog.Title
                        id={nestedDialogTitleId}
                        className="text-lg leading-6 font-bold tracking-[-0.02em] text-foreground"
                      >
                        포트폴리오 메모
                      </BaseDialog.Title>
                      <BaseDialog.Description className="text-sm leading-5.5 text-muted-foreground">
                        이 자산 배분과 함께 표시할 짧은 메모를 작성하세요.
                      </BaseDialog.Description>
                    </div>

                    <form
                      className="grid gap-4"
                      onSubmit={(event) => {
                        event.preventDefault();
                        setNestedStatus('메모를 저장했습니다');
                        setNoteValue('');
                        setEditorOpen(false);
                      }}
                    >
                      <TextArea
                        aria-labelledby={nestedDialogTitleId}
                        className="min-h-32"
                        controlSize="md"
                        placeholder="포트폴리오 메모를 입력하세요"
                        resize="vertical"
                        value={noteValue}
                        onValueChange={setNoteValue}
                      />

                      <div className="flex flex-col-reverse gap-2.5 t:flex-row t:justify-end">
                        <BaseDialog.Close
                          render={<Button appearance="outline" tone="neutral" />}
                        >
                          취소
                        </BaseDialog.Close>
                        <Button type="submit">메모 저장</Button>
                      </div>
                    </form>
                  </BaseDialog.Popup>
                </BaseDialog.Viewport>
              </BaseDialog.Portal>

              <AlertDialog open={confirmationOpen} onOpenChange={setConfirmationOpen}>
                <AlertDialogContent size="sm" tone="danger">
                  <AlertDialogHeader>
                    <AlertDialogIcon>
                      <Trash2Icon />
                    </AlertDialogIcon>
                    <AlertDialogHeading>
                      <AlertDialogTitle>이 메모를 삭제할까요?</AlertDialogTitle>
                      <AlertDialogDescription>
                        저장하지 않은 포트폴리오 메모가 영구적으로 삭제됩니다.
                      </AlertDialogDescription>
                    </AlertDialogHeading>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogClose appearance="outline" tone="neutral">
                      돌아가기
                    </AlertDialogClose>
                    <Button
                      tone="danger"
                      onClick={() => {
                        setConfirmationOpen(false);
                        setEditorOpen(false);
                        setNoteValue('');
                        setNestedStatus('메모를 삭제했습니다');
                      }}
                    >
                      메모 삭제
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </BaseDialog.Root>

            <span className="text-xs font-semibold text-muted-foreground">
              {nestedStatus}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="외부 열기 버튼과 타입이 지정된 데이터"
        description="여러 버튼이 하나의 Alert Dialog를 공유합니다. handle로 각 세션 데이터의 타입을 유지하며 Portal, Backdrop, Viewport, Popup을 개별 조합할 수 있습니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-lg justify-items-center gap-4">
            <div className="flex flex-wrap justify-center gap-2">
              {sessions.map((session) => (
                <AlertDialogTrigger
                  key={session.id}
                  id={`session-${session.id}`}
                  handle={sessionDialogHandle}
                  payload={{ device: session.device, location: session.location }}
                  appearance="outline"
                  tone="danger"
                  size="sm"
                >
                  <LogOutIcon aria-hidden="true" />
                  로그아웃 {session.device}
                </AlertDialogTrigger>
              ))}
            </div>

            <AlertDialog<SessionPayload>
              handle={sessionDialogHandle}
              onOpenChange={(nextOpen, details) => {
                if (!nextOpen) {
                  setSessionStatus(`닫힘 · ${details.reason}`);
                }
              }}
            >
              {({ payload }) => (
                <AlertDialogPortal>
                  <AlertDialogBackdrop />
                  <AlertDialogViewport>
                    <AlertDialogPopup appearance="soft" size="sm" tone="danger">
                      <AlertDialogHeader>
                        <AlertDialogIcon>
                          <ShieldAlertIcon />
                        </AlertDialogIcon>
                        <AlertDialogHeading>
                          <AlertDialogTitle>
                            {payload?.device ?? '이 기기'}에서 로그아웃할까요?
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            {payload?.location ?? '알 수 없는 위치'}에 있는 기기가 이
                            계정에서 즉시 로그아웃됩니다.
                          </AlertDialogDescription>
                        </AlertDialogHeading>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogClose appearance="ghost" tone="neutral">
                          취소
                        </AlertDialogClose>
                        <AlertDialogClose
                          tone="danger"
                          onClick={() =>
                            setSessionStatus(`${payload?.device ?? '기기'} 로그아웃 완료`)
                          }
                        >
                          로그아웃
                        </AlertDialogClose>
                      </AlertDialogFooter>
                    </AlertDialogPopup>
                  </AlertDialogViewport>
                </AlertDialogPortal>
              )}
            </AlertDialog>

            <span className="text-xs font-semibold text-muted-foreground">
              {sessionStatus}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
