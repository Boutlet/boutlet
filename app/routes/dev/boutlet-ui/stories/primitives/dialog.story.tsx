import { BellRingIcon, FolderOpenIcon, PencilIcon, Settings2Icon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import {
  createDialogHandle,
  Dialog,
  DialogBackdrop,
  DialogBody,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  type DialogPopupProps,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  DialogViewport,
} from '~/components/ui/primitives/dialog';
import { TextArea } from '~/components/ui/primitives/text-area';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type DialogAppearance = NonNullable<DialogPopupProps['appearance']>;
type DialogSize = NonNullable<DialogPopupProps['size']>;

type WorkspacePayload = {
  name: string;
  members: number;
};

const workspaceDialogHandle = createDialogHandle<WorkspacePayload>();

const appearanceOptions = [
  { label: '입체 배경', value: 'raised' },
  { label: '옅은 배경', value: 'soft' },
] as const satisfies readonly { label: string; value: DialogAppearance }[];

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
  { label: '전체 화면', value: 'full' },
] as const satisfies readonly { label: string; value: DialogSize }[];

const workspaces = [
  { id: 'portfolio', name: '포트폴리오', members: 8 },
  { id: 'research', name: '시장 조사', members: 14 },
] as const;

export function DialogStory() {
  const [appearance, setAppearance] = useState<DialogAppearance>('raised');
  const [size, setSize] = useState<DialogSize>('md');
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('다음 자산 재배분 시기를 확인하세요.');
  const [status, setStatus] = useState('저장한 변경 내용이 없습니다');
  const [workspaceStatus, setWorkspaceStatus] =
    useState('선택한 워크스페이스가 없습니다');

  return (
    <>
      <StorySection
        title="내용을 편집하는 모달"
        description="Content는 Portal, Backdrop, Viewport, Popup과 접근성을 갖춘 닫기 아이콘을 조합합니다. 열림 상태와 Base UI의 상태 변경 이유도 확인할 수 있습니다."
      >
        <StoryControls>
          <StorySelectControl<DialogAppearance>
            label="표현 방식"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<DialogSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <Dialog
              open={open}
              onOpenChange={(nextOpen, details) => {
                setOpen(nextOpen);
                setStatus(`${nextOpen ? '열림' : '닫힘'} · ${details.reason}`);
              }}
            >
              <DialogTrigger appearance="soft" tone="brand">
                <PencilIcon aria-hidden="true" />
                포트폴리오 메모 편집
              </DialogTrigger>

              <DialogContent
                closeButtonProps={{ label: '닫기' }}
                appearance={appearance}
                size={size}
              >
                <DialogHeader>
                  <DialogTitle>포트폴리오 메모</DialogTitle>
                  <DialogDescription>
                    협업자가 이 자산 배분 옆에서 확인할 설명을 작성하세요.
                  </DialogDescription>
                </DialogHeader>

                <form
                  className="grid gap-5"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setStatus('포트폴리오 메모를 저장했습니다');
                    setOpen(false);
                  }}
                >
                  <DialogBody className="grid gap-2">
                    <label
                      className="text-xs font-bold text-foreground"
                      htmlFor="dialog-note"
                    >
                      메모
                    </label>
                    <TextArea
                      id="dialog-note"
                      className="min-h-32"
                      placeholder="포트폴리오 메모를 입력하세요"
                      value={note}
                      onValueChange={setNote}
                    />
                  </DialogBody>

                  <DialogFooter>
                    <DialogClose appearance="outline" tone="neutral">
                      취소
                    </DialogClose>
                    <Button type="submit">메모 저장</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            <span className="text-xs font-semibold text-muted-foreground">{status}</span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="중첩 다이얼로그"
        description="하위 Dialog는 자체 배경을 표시하지 않습니다. 상위 Popup은 Base UI의 data-nested-dialog-open과 --nested-dialogs 값에 따라 중첩 상태를 표현합니다."
      >
        <PreviewCanvas>
          <div className="mx-auto w-fit">
            <Dialog>
              <DialogTrigger appearance="outline" tone="neutral">
                <BellRingIcon aria-hidden="true" />
                알림 설정
              </DialogTrigger>

              <DialogContent closeButtonProps={{ label: '닫기' }} size="md">
                <DialogHeader>
                  <DialogTitle>알림 설정</DialogTitle>
                  <DialogDescription>
                    포트폴리오 활동 소식을 받아 볼 방법을 선택하세요.
                  </DialogDescription>
                </DialogHeader>
                <DialogBody className="rounded-xl border border-border bg-surface px-4 py-3">
                  <p className="font-semibold">주간 포트폴리오 요약</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    매주 월요일 오전 9시 · 한국 시간
                  </p>
                </DialogBody>
                <DialogFooter>
                  <DialogClose appearance="ghost" tone="neutral">
                    완료
                  </DialogClose>

                  <Dialog>
                    <DialogTrigger appearance="soft" tone="brand">
                      <Settings2Icon aria-hidden="true" />
                      맞춤 설정
                    </DialogTrigger>
                    <DialogContent
                      closeButtonProps={{ label: '닫기' }}
                      appearance="soft"
                      size="sm"
                    >
                      <DialogHeader>
                        <DialogTitle>요약 내용 설정</DialogTitle>
                        <DialogDescription>
                          주간 요약에 포함할 시장 정보를 선택하세요.
                        </DialogDescription>
                      </DialogHeader>
                      <DialogBody className="grid gap-2 text-sm text-muted-foreground">
                        <span>시장 변동 · 사용</span>
                        <span>자산 배분 비중 변화 · 사용</span>
                        <span>추천 콘텐츠 · 사용 안 함</span>
                      </DialogBody>
                      <DialogFooter>
                        <DialogClose>설정 적용</DialogClose>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="외부 열기 버튼과 타입이 지정된 데이터"
        description="여러 외부 버튼이 타입이 지정된 handle로 하나의 Dialog를 공유합니다. Content 대신 필요한 구성 요소를 개별 조합할 수도 있습니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-lg justify-items-center gap-4">
            <div className="flex flex-wrap justify-center gap-2">
              {workspaces.map((workspace) => (
                <DialogTrigger
                  key={workspace.id}
                  id={`workspace-${workspace.id}`}
                  handle={workspaceDialogHandle}
                  payload={{ name: workspace.name, members: workspace.members }}
                  appearance="outline"
                  tone="neutral"
                  size="sm"
                >
                  <FolderOpenIcon aria-hidden="true" />
                  {workspace.name}
                </DialogTrigger>
              ))}
            </div>

            <Dialog<WorkspacePayload> handle={workspaceDialogHandle}>
              {({ payload }) => (
                <DialogPortal>
                  <DialogBackdrop />
                  <DialogViewport>
                    <DialogPopup appearance="soft" size="sm">
                      <DialogCloseButton label="닫기" />
                      <DialogHeader>
                        <DialogTitle>{payload?.name ?? '워크스페이스'}</DialogTitle>
                        <DialogDescription>
                          {payload?.members ?? 0} 명의 협업자가 현재 접근할 수 있습니다.
                        </DialogDescription>
                      </DialogHeader>
                      <DialogBody>
                        워크스페이스 정보는 열기 버튼에서 전달하므로 팝업이 해당 정보에
                        직접 의존하지 않습니다.
                      </DialogBody>
                      <DialogFooter>
                        <DialogClose
                          onClick={() =>
                            setWorkspaceStatus(
                              `${payload?.name ?? '워크스페이스'} 검토 완료`,
                            )
                          }
                        >
                          확인
                        </DialogClose>
                      </DialogFooter>
                    </DialogPopup>
                  </DialogViewport>
                </DialogPortal>
              )}
            </Dialog>

            <span className="text-xs font-semibold text-muted-foreground">
              {workspaceStatus}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
