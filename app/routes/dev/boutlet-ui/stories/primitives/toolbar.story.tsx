import {
  BoldIcon,
  CopyIcon,
  EllipsisIcon,
  InfoIcon,
  ItalicIcon,
  LinkIcon,
  Redo2Icon,
  SearchIcon,
  SettingsIcon,
  UnderlineIcon,
  Undo2Icon,
} from 'lucide-react';
import { useState } from 'react';

import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import { Toggle } from '~/components/ui/primitives/toggle';
import { ToggleGroup } from '~/components/ui/primitives/toggle-group';
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarInput,
  ToolbarLink,
  type ToolbarProps,
  ToolbarSeparator,
} from '~/components/ui/primitives/toolbar';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/primitives/tooltip';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type TextFormat = 'bold' | 'italic' | 'underline';
type ToolbarAppearance = NonNullable<ToolbarProps['appearance']>;
type ToolbarSize = NonNullable<ToolbarProps['size']>;
type ToolbarTone = NonNullable<ToolbarProps['tone']>;

const appearanceOptions = [
  { label: '입체 배경', value: 'raised' },
  { label: '옅은 배경', value: 'soft' },
  { label: '기본 배경', value: 'plain' },
] as const satisfies readonly { label: string; value: ToolbarAppearance }[];

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: ToolbarSize }[];

const toneOptions = [
  { label: '중립', value: 'neutral' },
  { label: '브랜드', value: 'brand' },
  { label: '위험', value: 'danger' },
] as const satisfies readonly { label: string; value: ToolbarTone }[];

export function ToolbarStory() {
  const [appearance, setAppearance] = useState<ToolbarAppearance>('raised');
  const [size, setSize] = useState<ToolbarSize>('md');
  const [tone, setTone] = useState<ToolbarTone>('brand');
  const [formats, setFormats] = useState<TextFormat[]>(['bold']);
  const [status, setStatus] = useState('선택한 동작이 없습니다');

  return (
    <TooltipProvider>
      <StorySection
        title="서식 도구 모음"
        description="방향키로 도구 모음 안의 버튼, 토글, 팝업 열기 버튼 사이를 이동합니다. 루트의 크기와 색상이 내부 요소에 전달됩니다."
      >
        <StoryControls>
          <StorySelectControl<ToolbarAppearance>
            label="표현 방식"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<ToolbarTone>
            label="색상"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<ToolbarSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid max-w-full justify-items-center gap-4">
            <Toolbar
              aria-label="게시물 서식"
              appearance={appearance}
              size={size}
              tone={tone}
            >
              <ToolbarGroup aria-label="편집 기록">
                <ToolbarButton
                  aria-label="실행 취소"
                  onClick={() => setStatus('실행 취소를 선택했습니다')}
                >
                  <Undo2Icon aria-hidden="true" />
                </ToolbarButton>
                <ToolbarButton
                  aria-label="다시 실행"
                  onClick={() => setStatus('다시 실행을 선택했습니다')}
                >
                  <Redo2Icon aria-hidden="true" />
                </ToolbarButton>
              </ToolbarGroup>

              <ToolbarSeparator />

              <ToggleGroup<TextFormat>
                aria-label="텍스트 서식"
                multiple
                attached={false}
                value={formats}
                onValueChange={setFormats}
              >
                <Tooltip>
                  <TooltipTrigger
                    aria-label="굵게"
                    render={<ToolbarButton render={<Toggle value="bold" />} />}
                  >
                    <BoldIcon aria-hidden="true" />
                  </TooltipTrigger>
                  <TooltipContent>굵게</TooltipContent>
                </Tooltip>
                <ToolbarButton aria-label="기울임" render={<Toggle value="italic" />}>
                  <ItalicIcon aria-hidden="true" />
                </ToolbarButton>
                <ToolbarButton aria-label="밑줄" render={<Toggle value="underline" />}>
                  <UnderlineIcon aria-hidden="true" />
                </ToolbarButton>
              </ToggleGroup>

              <ToolbarSeparator />

              <Menu>
                <ToolbarButton
                  aria-label="서식 더 보기"
                  render={<MenuTrigger appearance="unstyled" />}
                >
                  <EllipsisIcon aria-hidden="true" />
                </ToolbarButton>
                <MenuPortal>
                  <MenuPositioner align="end" sideOffset={8}>
                    <MenuPopup>
                      <MenuItem onClick={() => setStatus('링크를 삽입했습니다')}>
                        <LinkIcon aria-hidden="true" />
                        링크 삽입
                      </MenuItem>
                      <MenuItem onClick={() => setStatus('서식을 복사했습니다')}>
                        <CopyIcon aria-hidden="true" />
                        서식 복사
                      </MenuItem>
                    </MenuPopup>
                  </MenuPositioner>
                </MenuPortal>
              </Menu>
            </Toolbar>

            <span className="text-xs font-semibold text-muted-foreground">
              활성 항목: {formats.length ? formats.join(', ') : '없음'} · {status}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="입력창과 링크 조합"
        description="가로 도구 모음에는 텍스트 입력창을 하나만 두고 마지막에 배치하는 것이 좋습니다. 입력창에서는 방향키를 커서 이동에 사용하기 때문입니다."
      >
        <PreviewCanvas>
          <Toolbar aria-label="시장 도구" appearance="soft" tone="neutral">
            <ToolbarGroup aria-label="도구">
              <Tooltip>
                <TooltipTrigger aria-label="시장 정보" render={<ToolbarButton />}>
                  <InfoIcon aria-hidden="true" />
                </TooltipTrigger>
                <TooltipContent>시장 정보</TooltipContent>
              </Tooltip>
              <ToolbarButton
                aria-label="설정"
                onClick={() => setStatus('설정을 선택했습니다')}
              >
                <SettingsIcon aria-hidden="true" />
              </ToolbarButton>
            </ToolbarGroup>
            <ToolbarSeparator />
            <ToolbarLink href="#toolbar-guidance" appearance="ghost">
              사용 안내
            </ToolbarLink>
            <ToolbarSeparator />
            <span className="relative">
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 z-1 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <ToolbarInput
                aria-label="시장 검색"
                className="w-40 pl-8"
                placeholder="시장 검색"
              />
            </span>
          </Toolbar>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="세로 배치와 비활성 그룹"
        description="세로 배치에서는 탐색 축과 구분선 방향이 함께 바뀝니다. 기본적으로 비활성 항목에도 포커스를 이동할 수 있어 항목의 존재를 확인할 수 있습니다."
      >
        <PreviewCanvas>
          <Toolbar
            aria-label="편집 도구"
            orientation="vertical"
            appearance="raised"
            size="sm"
            tone="brand"
          >
            <ToolbarButton onClick={() => setStatus('상세 정보를 선택했습니다')}>
              <InfoIcon aria-hidden="true" />
              상세 정보
            </ToolbarButton>
            <ToolbarSeparator />
            <ToolbarGroup aria-label="사용할 수 없는 도구" disabled>
              <ToolbarButton>
                <LinkIcon aria-hidden="true" />
                링크
              </ToolbarButton>
              <ToolbarButton>
                <CopyIcon aria-hidden="true" />
                복제
              </ToolbarButton>
            </ToolbarGroup>
          </Toolbar>
        </PreviewCanvas>
      </StorySection>
    </TooltipProvider>
  );
}
