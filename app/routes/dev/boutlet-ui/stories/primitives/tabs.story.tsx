import { FolderIcon, LayoutDashboardIcon, UserIcon } from 'lucide-react';
import { useState } from 'react';

import {
  ScrollArea,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from '~/components/ui/primitives/scroll-area';
import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  type TabsProps,
  TabsTab,
} from '~/components/ui/primitives/tabs';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type TabsAppearance = NonNullable<TabsProps['appearance']>;
type TabsSize = NonNullable<TabsProps['size']>;
type TabsTone = NonNullable<TabsProps['tone']>;
type ActivationMode = 'automatic' | 'manual';
type WorkspaceTab = 'account' | 'overview' | 'projects';

const appearanceOptions = [
  { label: '둥근 배경', value: 'pill' },
  { label: '밑줄', value: 'underline' },
] as const satisfies readonly { label: string; value: TabsAppearance }[];

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: TabsSize }[];

const toneOptions = [
  { label: '브랜드', value: 'brand' },
  { label: '중립', value: 'neutral' },
] as const satisfies readonly { label: string; value: TabsTone }[];

const activationOptions = [
  { label: '수동', value: 'manual' },
  { label: '자동', value: 'automatic' },
] as const satisfies readonly { label: string; value: ActivationMode }[];

const workspacePanels = {
  overview: {
    eyebrow: '워크스페이스 현황',
    title: '중요한 소식을 한눈에',
    description: '최근 활동, 포트폴리오 변화, 저장한 시장 정보를 한곳에서 확인하세요.',
  },
  projects: {
    eyebrow: '진행 중인 프로젝트',
    title: '보고서 3개를 작성 중입니다',
    description: '워크스페이스에서 공유한 조사 자료와 주간 시장 보고서를 확인하세요.',
  },
  account: {
    eyebrow: '계정 설정',
    title: '프로필이 최신 상태입니다',
    description: '연결된 계정, 보안, 알림, 화면 표시 설정을 관리하세요.',
  },
} as const;

const overflowTabs = [
  ['market', '시장', '실시간 시장 요약과 관심 목록의 변화입니다.'],
  ['portfolio', '포트폴리오', '자산 배분, 수익률, 계정 잔액입니다.'],
  ['activity', '활동', '거래 내역과 워크스페이스 활동입니다.'],
  ['collectibles', '수집품', '정리된 컬렉션과 최근 자산입니다.'],
  ['alerts', '알림', '저장한 가격·활동 알림입니다.'],
  ['reports', '보고서', '예약하거나 내보낸 시장 보고서입니다.'],
  ['settings', '설정', '워크스페이스 동작과 공개 범위 설정입니다.'],
] as const;

export function TabsStory() {
  const [value, setValue] = useState<WorkspaceTab>('overview');
  const [appearance, setAppearance] = useState<TabsAppearance>('pill');
  const [size, setSize] = useState<TabsSize>('md');
  const [tone, setTone] = useState<TabsTone>('brand');
  const [activationMode, setActivationMode] = useState<ActivationMode>('manual');
  const [changeReason, setChangeReason] = useState('조작 대기 중');

  return (
    <>
      <StorySection
        title="표현 방식과 활성화"
        description="방향키는 포커스를 이동합니다. 수동 모드에서는 Enter나 Space로 탭을 선택하고, 자동 모드에서는 포커스 이동과 함께 탭이 선택됩니다."
      >
        <StoryControls>
          <StorySelectControl<TabsAppearance>
            label="표현 방식"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<TabsSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<TabsTone>
            label="색상"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<ActivationMode>
            label="활성화 방식"
            options={activationOptions}
            value={activationMode}
            onValueChange={setActivationMode}
          />
        </StoryControls>

        <PreviewCanvas>
          <Tabs
            className="mx-auto w-full max-w-2xl"
            value={value}
            appearance={appearance}
            size={size}
            tone={tone}
            onValueChange={(nextValue, details) => {
              setValue(nextValue as WorkspaceTab);
              setChangeReason(
                `${details.reason} · ${details.activationDirection} 활성화`,
              );
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList activateOnFocus={activationMode === 'automatic'}>
                <TabsTab value="overview">
                  <LayoutDashboardIcon aria-hidden="true" />
                  개요
                </TabsTab>
                <TabsTab value="projects">
                  <FolderIcon aria-hidden="true" />
                  프로젝트
                </TabsTab>
                <TabsTab value="account">
                  <UserIcon aria-hidden="true" />
                  계정
                </TabsTab>
                <TabsIndicator />
              </TabsList>
              <span
                aria-live="polite"
                className="text-[0.6875rem] font-semibold text-muted-foreground"
              >
                {changeReason}
              </span>
            </div>

            <div className="relative grid min-h-44 overflow-hidden rounded-xl border border-border bg-surface-raised shadow-[0_14px_38px_-30px_rgb(15_23_42/0.48)]">
              {(Object.keys(workspacePanels) as WorkspaceTab[]).map((tabValue) => {
                const panel = workspacePanels[tabValue];

                return (
                  <TabsPanel
                    key={tabValue}
                    value={tabValue}
                    keepMounted
                    className="grid content-center p-6"
                  >
                    <p className="text-[0.6875rem] font-bold tracking-[0.08em] text-brand-text uppercase">
                      {panel.eyebrow}
                    </p>
                    <h3 className="mt-2 text-xl font-black tracking-tight text-foreground">
                      {panel.title}
                    </h3>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                      {panel.description}
                    </p>
                  </TabsPanel>
                );
              })}
            </div>
          </Tabs>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="세로 배치"
        description="배치 방향에 따라 방향키 탐색, 루트 배치, 선택 표시와 패널 전환 방향이 함께 바뀝니다. 별도의 세로 탭 컴포넌트는 필요하지 않습니다."
      >
        <PreviewCanvas>
          <Tabs
            className="mx-auto min-h-64 w-full max-w-2xl"
            defaultValue="profile"
            orientation="vertical"
            appearance="underline"
            tone="neutral"
          >
            <TabsList activateOnFocus>
              <TabsTab value="profile">프로필</TabsTab>
              <TabsTab value="security">보안</TabsTab>
              <TabsTab value="notifications">알림</TabsTab>
              <TabsTab value="billing" disabled>
                결제
              </TabsTab>
              <TabsIndicator />
            </TabsList>

            <div className="relative grid min-w-0 flex-1 overflow-hidden rounded-xl border border-border bg-surface-raised">
              <TabsPanel value="profile" keepMounted className="p-6">
                <h3 className="font-bold text-foreground">공개 프로필</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Boutlet에 표시할 사용자 정보와 프로필을 관리하세요.
                </p>
              </TabsPanel>
              <TabsPanel value="security" keepMounted className="p-6">
                <h3 className="font-bold text-foreground">계정 보안</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  로그인 세션, 복구 방법, 연결된 계정을 확인하세요.
                </p>
              </TabsPanel>
              <TabsPanel value="notifications" keepMounted className="p-6">
                <h3 className="font-bold text-foreground">알림 수신 방법</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  시장 알림과 워크스페이스 소식을 받을 시점을 선택하세요.
                </p>
              </TabsPanel>
              <TabsPanel value="billing" keepMounted className="p-6">
                이 워크스페이스에서는 결제 설정을 사용할 수 없습니다.
              </TabsPanel>
            </div>
          </Tabs>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="스크롤 가능한 탭 목록"
        description="Tabs.List를 ScrollArea.Viewport로 렌더링하면 탭 목록의 의미를 유지하면서 가로 스크롤과 맞춤 스크롤바를 사용할 수 있습니다."
      >
        <PreviewCanvas>
          <Tabs
            className="mx-auto w-full max-w-3xl"
            defaultValue="market"
            appearance="pill"
            size="sm"
          >
            <ScrollArea
              className="h-12 w-full rounded-[0.75rem] bg-neutral-soft"
              size="sm"
              tone="brand"
            >
              <TabsList
                activateOnFocus
                className="h-full items-start pb-3"
                render={<ScrollAreaViewport fade="horizontal" />}
              >
                {overflowTabs.map(([tabValue, label]) => (
                  <TabsTab key={tabValue} value={tabValue}>
                    {label}
                  </TabsTab>
                ))}
                <TabsIndicator />
              </TabsList>
              <ScrollAreaScrollbar orientation="horizontal" visibility="always">
                <ScrollAreaThumb />
              </ScrollAreaScrollbar>
            </ScrollArea>

            <div className="relative grid min-h-32 overflow-hidden rounded-xl border border-border bg-surface-raised">
              {overflowTabs.map(([tabValue, label, description]) => (
                <TabsPanel key={tabValue} value={tabValue} keepMounted className="p-5">
                  <h3 className="font-bold text-foreground">{label}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{description}</p>
                </TabsPanel>
              ))}
            </div>
          </Tabs>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
