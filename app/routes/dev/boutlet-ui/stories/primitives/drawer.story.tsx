import {
  BellRingIcon,
  ChevronsUpIcon,
  FolderOpenIcon,
  Layers3Icon,
  PanelBottomOpenIcon,
  SlidersHorizontalIcon,
} from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import {
  createDrawerHandle,
  Drawer,
  DrawerBackdrop,
  DrawerBody,
  DrawerClose,
  DrawerCloseButton,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerGrip,
  DrawerHeader,
  DrawerPanel,
  DrawerPopup,
  type DrawerPopupProps,
  DrawerPortal,
  type DrawerProps,
  type DrawerSnapPoint,
  DrawerTitle,
  DrawerTrigger,
  DrawerViewport,
  DrawerVirtualKeyboardProvider,
} from '~/components/ui/primitives/drawer';
import { Input } from '~/components/ui/primitives/input';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type DrawerAppearance = NonNullable<DrawerPopupProps['appearance']>;
type DrawerDirection = NonNullable<DrawerProps['swipeDirection']>;

type WorkspacePayload = {
  members: number;
  name: string;
};

const workspaceDrawerHandle = createDrawerHandle<WorkspacePayload>();
const snapPoints: DrawerSnapPoint[] = ['18rem', 1];

const appearanceOptions = [
  { label: '입체 배경', value: 'raised' },
  { label: '옅은 배경', value: 'soft' },
] as const satisfies readonly { label: string; value: DrawerAppearance }[];

const directionOptions = [
  { label: '아래쪽', value: 'down' },
  { label: '위쪽', value: 'up' },
  { label: '오른쪽', value: 'right' },
  { label: '왼쪽', value: 'left' },
] as const satisfies readonly { label: string; value: DrawerDirection }[];

const workspaces = [
  { id: 'portfolio', members: 8, name: '포트폴리오' },
  { id: 'research', members: 14, name: '시장 조사' },
] as const;

export function DrawerStory() {
  const [appearance, setAppearance] = useState<DrawerAppearance>('raised');
  const [direction, setDirection] = useState<DrawerDirection>('down');
  const [snapPoint, setSnapPoint] = useState<DrawerSnapPoint | null>(snapPoints[0]);
  const [snapStatus, setSnapStatus] = useState('접힌 높이');
  const [workspaceStatus, setWorkspaceStatus] =
    useState('선택한 워크스페이스가 없습니다');

  return (
    <>
      <StorySection
        title="방향별 드로어"
        description="Base UI의 swipeDirection에 따라 표시 방향이 바뀝니다. 손잡이나 패널을 화면 가장자리로 끌어 닫을 수 있으며, 표현 방식과 방향별 크기는 BUI 스타일로 적용합니다."
      >
        <StoryControls>
          <StorySelectControl<DrawerDirection>
            label="표시 위치"
            options={directionOptions}
            value={direction}
            onValueChange={setDirection}
          />
          <StorySelectControl<DrawerAppearance>
            label="표현 방식"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto w-fit">
            <Drawer swipeDirection={direction}>
              <DrawerTrigger appearance="soft" tone="brand">
                <PanelBottomOpenIcon aria-hidden="true" />
                {directionOptions.find((item) => item.value === direction)?.label}에서
                열기
              </DrawerTrigger>

              <DrawerPanel closeButtonProps={{ label: '닫기' }} appearance={appearance}>
                <DrawerContent>
                  <DrawerHeader>
                    <DrawerTitle>포트폴리오 활동</DrawerTitle>
                    <DrawerDescription>
                      가까운 화면 가장자리로 밀거나 닫기 버튼을 누르세요.
                    </DrawerDescription>
                  </DrawerHeader>
                  <DrawerBody className="grid gap-3">
                    {[
                      '비트코인 배분 비중이 변경되었습니다',
                      '주간 보고서가 준비되었습니다',
                      '메모 2개가 추가되었습니다',
                    ].map((activity) => (
                      <div
                        key={activity}
                        className="rounded-xl border border-border bg-surface px-4 py-3 font-semibold"
                      >
                        {activity}
                      </div>
                    ))}
                  </DrawerBody>
                  <DrawerFooter>
                    <DrawerClose appearance="outline" tone="neutral">
                      드로어 닫기
                    </DrawerClose>
                  </DrawerFooter>
                </DrawerContent>
              </DrawerPanel>
            </Drawer>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="고정 높이와 가상 키보드"
        description="접힌 미리보기와 전체 높이 사이의 고정 위치를 제어합니다. VirtualKeyboardProvider를 적용한 드로어는 가상 키보드 높이를 반영해 위치를 조절합니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <Drawer
              snapPoint={snapPoint}
              snapPoints={snapPoints}
              snapToSequentialPoints
              onSnapPointChange={(nextSnapPoint, details) => {
                setSnapPoint(nextSnapPoint);
                setSnapStatus(
                  `${nextSnapPoint === 1 ? '펼쳐짐' : '접힘'} · ${details.reason}`,
                );
              }}
            >
              <DrawerTrigger appearance="outline" tone="neutral">
                <ChevronsUpIcon aria-hidden="true" />
                자산 배분 패널 열기
              </DrawerTrigger>

              <DrawerVirtualKeyboardProvider>
                <DrawerPanel
                  closeButtonProps={{ label: '닫기' }}
                  className="h-[calc(100dvh-1rem)] max-h-[calc(100dvh-1rem)]"
                >
                  <DrawerContent className="overflow-hidden">
                    <DrawerHeader className="border-b border-border pb-4">
                      <DrawerTitle>자산 배분 검토</DrawerTitle>
                      <DrawerDescription>
                        드래그해 접힌 높이와 펼친 높이 사이를 이동해 보세요.
                      </DrawerDescription>
                    </DrawerHeader>
                    <DrawerBody className="min-h-0 overflow-y-auto">
                      <label
                        className="mb-2 block text-xs font-bold text-foreground"
                        htmlFor="drawer-scenario-name"
                      >
                        시나리오 이름
                      </label>
                      <Input
                        id="drawer-scenario-name"
                        defaultValue="균형 있는 성장"
                        data-base-ui-swipe-ignore
                      />

                      <div className="mt-5 grid gap-2">
                        {Array.from({ length: 10 }, (_, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3"
                          >
                            <span className="font-semibold">자산 정보 {index + 1}</span>
                            <span className="text-xs text-muted-foreground">
                              {index % 2 === 0 ? '포함됨' : '검토'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </DrawerBody>
                    <DrawerFooter className="border-t border-border bg-surface-raised">
                      <Button
                        appearance="ghost"
                        tone="neutral"
                        onClick={() => setSnapPoint(snapPoints[0])}
                      >
                        접힘
                      </Button>
                      <Button onClick={() => setSnapPoint(1)}>펼치기</Button>
                    </DrawerFooter>
                  </DrawerContent>
                </DrawerPanel>
              </DrawerVirtualKeyboardProvider>
            </Drawer>

            <span className="text-xs font-semibold text-muted-foreground">
              {snapStatus}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="중첩 드로어"
        description="Base UI가 하위 드로어의 배경을 생략합니다. 상위 패널은 data-nested-drawer-open, data-nested-drawer-swiping, --nested-drawers 값에 따라 중첩 및 스와이프 상태를 표현합니다."
      >
        <PreviewCanvas>
          <div className="mx-auto w-fit">
            <Drawer>
              <DrawerTrigger appearance="outline" tone="neutral">
                <Layers3Icon aria-hidden="true" />
                중첩 드로어 열기
              </DrawerTrigger>
              <DrawerPanel closeButtonProps={{ label: '닫기' }}>
                <DrawerContent>
                  <DrawerHeader>
                    <DrawerTitle>계정</DrawerTitle>
                    <DrawerDescription>
                      각각 독립적으로 관리되는 패널에서 계정 설정을 확인하세요.
                    </DrawerDescription>
                  </DrawerHeader>
                  <DrawerBody>
                    <div className="rounded-xl border border-border bg-surface px-4 py-3">
                      패스키와 2단계 인증이 활성화되어 있습니다.
                    </div>
                  </DrawerBody>
                  <DrawerFooter>
                    <DrawerClose appearance="ghost" tone="neutral">
                      완료
                    </DrawerClose>
                    <Drawer>
                      <DrawerTrigger appearance="soft" tone="brand">
                        <SlidersHorizontalIcon aria-hidden="true" />
                        보안 정보
                      </DrawerTrigger>
                      <DrawerPanel closeButtonProps={{ label: '닫기' }} appearance="soft">
                        <DrawerContent>
                          <DrawerHeader>
                            <DrawerTitle>보안 정보</DrawerTitle>
                            <DrawerDescription>
                              이 계정에 기기 3대가 로그인되어 있습니다.
                            </DrawerDescription>
                          </DrawerHeader>
                          <DrawerBody className="text-muted-foreground">
                            MacBook Pro · iPhone · 복구 세션
                          </DrawerBody>
                          <DrawerFooter>
                            <DrawerClose>확인</DrawerClose>
                          </DrawerFooter>
                        </DrawerContent>
                      </DrawerPanel>
                    </Drawer>
                  </DrawerFooter>
                </DrawerContent>
              </DrawerPanel>
            </Drawer>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="외부 열기 버튼과 타입이 지정된 데이터"
        description="여러 외부 버튼이 타입이 지정된 handle로 오른쪽 드로어 하나를 공유합니다. Portal, Backdrop, Viewport, Popup, Content, Grip을 개별 조합할 수 있습니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-lg justify-items-center gap-4">
            <div className="flex flex-wrap justify-center gap-2">
              {workspaces.map((workspace) => (
                <DrawerTrigger
                  key={workspace.id}
                  id={`drawer-workspace-${workspace.id}`}
                  handle={workspaceDrawerHandle}
                  payload={{ members: workspace.members, name: workspace.name }}
                  appearance="outline"
                  tone="neutral"
                  size="sm"
                >
                  <FolderOpenIcon aria-hidden="true" />
                  {workspace.name}
                </DrawerTrigger>
              ))}
            </div>

            <Drawer<WorkspacePayload>
              handle={workspaceDrawerHandle}
              swipeDirection="right"
            >
              {({ payload }) => (
                <DrawerPortal>
                  <DrawerBackdrop />
                  <DrawerViewport>
                    <DrawerPopup appearance="soft">
                      <DrawerGrip />
                      <DrawerCloseButton label="닫기" />
                      <DrawerContent>
                        <DrawerHeader>
                          <DrawerTitle>{payload?.name ?? '워크스페이스'}</DrawerTitle>
                          <DrawerDescription>
                            {payload?.members ?? 0} 명의 협업자가 현재 접근할 수 있습니다.
                          </DrawerDescription>
                        </DrawerHeader>
                        <DrawerBody>
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <BellRingIcon aria-hidden="true" className="size-4" />
                            워크스페이스 주간 요약이 활성화되어 있습니다.
                          </div>
                        </DrawerBody>
                        <DrawerFooter>
                          <DrawerClose
                            onClick={() =>
                              setWorkspaceStatus(
                                `${payload?.name ?? '워크스페이스'} 검토 완료`,
                              )
                            }
                          >
                            확인
                          </DrawerClose>
                        </DrawerFooter>
                      </DrawerContent>
                    </DrawerPopup>
                  </DrawerViewport>
                </DrawerPortal>
              )}
            </Drawer>

            <span className="text-xs font-semibold text-muted-foreground">
              {workspaceStatus}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
