import {
  ChartNoAxesCombinedIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  EllipsisIcon,
  EyeIcon,
  ListIcon,
  LogOutIcon,
  SettingsIcon,
  Share2Icon,
  Trash2Icon,
  UserRoundIcon,
} from 'lucide-react';
import { useState } from 'react';

import {
  createMenuHandle,
  Menu,
  MenuArrow,
  MenuCheckboxItem,
  MenuCheckboxItemIndicator,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuSeparator,
  MenuShortcut,
  MenuSubmenu,
  MenuSubmenuTrigger,
  MenuTrigger,
  MenuViewport,
} from '~/components/ui/primitives/menu';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

const marketMenus = {
  bitcoin: ['비트코인 열기', 'BTC 알림 추가', 'BTC 주소 복사'],
  ethereum: ['이더리움 열기', 'ETH 알림 추가'],
  solana: ['솔라나 열기', 'SOL 알림 추가', '검증인 보기'],
} as const;

type MarketMenu = keyof typeof marketMenus;
type ViewMode = 'chart' | 'list';

const marketMenuHandle = createMenuHandle<MarketMenu>();

export function MenuStory() {
  const [lastAction, setLastAction] = useState('선택한 동작이 없습니다');
  const [showBalances, setShowBalances] = useState(true);
  const [showPerformance, setShowPerformance] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('chart');

  return (
    <>
      <StorySection
        title="동작 메뉴와 하위 메뉴"
        description="메뉴 항목, 그룹, 단축키, 위험 동작의 색상, 하위 팝업 위치를 Base UI 구성 요소로 직접 조합합니다."
      >
        <PreviewCanvas>
          <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4">
            <Menu>
              <MenuTrigger>
                계정
                <ChevronDownIcon aria-hidden="true" className="size-4" />
              </MenuTrigger>
              <MenuPortal>
                <MenuPositioner align="start" sideOffset={10}>
                  <MenuPopup>
                    <MenuArrow />
                    <MenuGroup>
                      <MenuGroupLabel>계정</MenuGroupLabel>
                      <MenuItem onClick={() => setLastAction('프로필을 열었습니다')}>
                        <UserRoundIcon aria-hidden="true" />
                        프로필
                        <MenuShortcut>⌘P</MenuShortcut>
                      </MenuItem>
                      <MenuItem onClick={() => setLastAction('설정을 열었습니다')}>
                        <SettingsIcon aria-hidden="true" />
                        설정
                        <MenuShortcut>⌘,</MenuShortcut>
                      </MenuItem>
                      <MenuItem disabled>
                        <Share2Icon aria-hidden="true" />팀 공유
                      </MenuItem>
                    </MenuGroup>

                    <MenuSeparator />

                    <MenuSubmenu>
                      <MenuSubmenuTrigger openOnHover>
                        <CopyIcon aria-hidden="true" />
                        다른 형식으로 복사
                      </MenuSubmenuTrigger>
                      <MenuPortal>
                        <MenuPositioner sideOffset={6} alignOffset={-6}>
                          <MenuPopup>
                            <MenuItem
                              inset
                              onClick={() => setLastAction('텍스트로 복사했습니다')}
                            >
                              일반 텍스트
                            </MenuItem>
                            <MenuItem
                              inset
                              onClick={() => setLastAction('JSON으로 복사했습니다')}
                            >
                              JSON
                            </MenuItem>
                          </MenuPopup>
                        </MenuPositioner>
                      </MenuPortal>
                    </MenuSubmenu>

                    <MenuItem onClick={() => setLastAction('로그아웃했습니다')}>
                      <LogOutIcon aria-hidden="true" />
                      로그아웃
                    </MenuItem>
                    <MenuItem
                      tone="danger"
                      onClick={() => setLastAction('삭제를 요청했습니다')}
                    >
                      <Trash2Icon aria-hidden="true" />
                      계정 삭제
                    </MenuItem>
                  </MenuPopup>
                </MenuPositioner>
              </MenuPortal>
            </Menu>

            <span className="rounded-full bg-neutral-soft px-3 py-1 text-xs font-semibold text-neutral-text">
              {lastAction}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="체크박스와 라디오 메뉴"
        description="체크박스와 라디오 항목은 선택 상태를 각각 관리합니다. Base UI 기본 동작에 따라 선택 후에도 메뉴가 열려 있어 여러 설정을 연이어 변경할 수 있습니다."
      >
        <PreviewCanvas>
          <div className="mx-auto flex w-fit items-center gap-3">
            <Menu>
              <MenuTrigger appearance="icon" aria-label="포트폴리오 표시 설정">
                <EllipsisIcon aria-hidden="true" />
              </MenuTrigger>
              <MenuPortal>
                <MenuPositioner align="end" sideOffset={8}>
                  <MenuPopup>
                    <MenuGroup>
                      <MenuGroupLabel>표시할 데이터</MenuGroupLabel>
                      <MenuCheckboxItem
                        checked={showBalances}
                        onCheckedChange={setShowBalances}
                      >
                        <MenuCheckboxItemIndicator />
                        잔액 표시
                      </MenuCheckboxItem>
                      <MenuCheckboxItem
                        checked={showPerformance}
                        onCheckedChange={setShowPerformance}
                      >
                        <MenuCheckboxItemIndicator />
                        수익률 표시
                      </MenuCheckboxItem>
                    </MenuGroup>

                    <MenuSeparator />

                    <MenuRadioGroup<ViewMode>
                      value={viewMode}
                      onValueChange={setViewMode}
                    >
                      <MenuGroupLabel>보기 방식</MenuGroupLabel>
                      <MenuRadioItem value="chart">
                        <MenuRadioItemIndicator />
                        <ChartNoAxesCombinedIcon aria-hidden="true" />
                        차트
                      </MenuRadioItem>
                      <MenuRadioItem value="list">
                        <MenuRadioItemIndicator />
                        <ListIcon aria-hidden="true" />
                        목록
                      </MenuRadioItem>
                    </MenuRadioGroup>
                  </MenuPopup>
                </MenuPositioner>
              </MenuPortal>
            </Menu>

            <div className="grid gap-0.5 text-xs">
              <span className="font-semibold text-foreground">
                {viewMode === 'chart' ? '차트' : '목록'} 보기
              </span>
              <span className="text-muted-foreground">
                {showBalances ? '잔액 표시 중' : '잔액 숨김'} ·{' '}
                {showPerformance ? '수익률 표시 중' : '수익률 숨김'}
              </span>
            </div>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="외부 열기 버튼과 전달 데이터"
        description="타입이 지정된 handle 하나로 루트 밖의 버튼을 연결합니다. 활성 버튼이 바뀌면 Viewport가 내용 전환 효과를 보여줍니다."
      >
        <PreviewCanvas>
          <div className="mx-auto flex flex-wrap items-center justify-center gap-2">
            {(Object.keys(marketMenus) as MarketMenu[]).map((market) => (
              <MenuTrigger
                key={market}
                handle={marketMenuHandle}
                payload={market}
                className="capitalize"
              >
                {market}
              </MenuTrigger>
            ))}

            <Menu<MarketMenu> handle={marketMenuHandle} modal={false}>
              {({ payload }) => (
                <MenuPortal>
                  <MenuPositioner align="start" sideOffset={8}>
                    <MenuPopup>
                      <MenuViewport>
                        {payload && (
                          <MenuGroup>
                            <MenuGroupLabel className="capitalize">
                              {payload}
                            </MenuGroupLabel>
                            {marketMenus[payload].map((item, index) => (
                              <MenuItem key={item} onClick={() => setLastAction(item)}>
                                {index === 0 ? (
                                  <EyeIcon aria-hidden="true" />
                                ) : index === 1 ? (
                                  <CheckIcon aria-hidden="true" />
                                ) : (
                                  <CopyIcon aria-hidden="true" />
                                )}
                                {item}
                              </MenuItem>
                            ))}
                          </MenuGroup>
                        )}
                      </MenuViewport>
                    </MenuPopup>
                  </MenuPositioner>
                </MenuPortal>
              )}
            </Menu>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
