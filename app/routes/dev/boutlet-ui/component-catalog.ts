import type { ComponentType } from 'react';

import { postComponentGroup } from './post-catalog';
import { LoginStory } from './stories/auth/login.story';
import { AccordionStory } from './stories/primitives/accordion.story';
import { AlertDialogStory } from './stories/primitives/alert-dialog.story';
import { AutocompleteStory } from './stories/primitives/autocomplete.story';
import { AvatarStory } from './stories/primitives/avatar.story';
import { ButtonStory } from './stories/primitives/button.story';
import { CarouselStory } from './stories/primitives/carousel.story';
import { CheckboxStory } from './stories/primitives/checkbox.story';
import { CheckboxGroupStory } from './stories/primitives/checkbox-group.story';
import { CollapsibleStory } from './stories/primitives/collapsible.story';
import { ComboboxStory } from './stories/primitives/combobox.story';
import { DatePickerStory } from './stories/primitives/date-picker.story';
import { DialogStory } from './stories/primitives/dialog.story';
import { DrawerStory } from './stories/primitives/drawer.story';
import { FieldStory } from './stories/primitives/field.story';
import { FieldsetStory } from './stories/primitives/fieldset.story';
import { FormStory } from './stories/primitives/form.story';
import { InputStory } from './stories/primitives/input.story';
import { MenuStory } from './stories/primitives/menu.story';
import { MeterStory } from './stories/primitives/meter.story';
import { NumberFieldStory } from './stories/primitives/number-field.story';
import { OTPFieldStory } from './stories/primitives/otp-field.story';
import { PopoverStory } from './stories/primitives/popover.story';
import { PreviewCardStory } from './stories/primitives/preview-card.story';
import { ProgressStory } from './stories/primitives/progress.story';
import { RadioStory } from './stories/primitives/radio.story';
import { ScrollAreaStory } from './stories/primitives/scroll-area.story';
import { SelectStory } from './stories/primitives/select.story';
import { SeparatorStory } from './stories/primitives/separator.story';
import { SkeletonStory } from './stories/primitives/skeleton.story';
import { SliderStory } from './stories/primitives/slider.story';
import { SwitchStory } from './stories/primitives/switch.story';
import { TableStory } from './stories/primitives/table.story';
import { TabsStory } from './stories/primitives/tabs.story';
import { TextAreaStory } from './stories/primitives/text-area.story';
import { ToastStory } from './stories/primitives/toast.story';
import { ToggleStory } from './stories/primitives/toggle.story';
import { ToggleGroupStory } from './stories/primitives/toggle-group.story';
import { ToolbarStory } from './stories/primitives/toolbar.story';
import { TooltipStory } from './stories/primitives/tooltip.story';

export type ComponentStoryDefinition = {
  id: string;
  label: string;
  description: string;
  Story: ComponentType;
};

export type ComponentGroupDefinition = {
  id: string;
  label: string;
  stories: readonly ComponentStoryDefinition[];
};

export const componentCatalog = [
  {
    id: 'auth',
    label: 'Auth',
    stories: [
      {
        id: 'login',
        label: 'Login',
        description: '이메일 인증 코드 입력과 만료·재전송·미가입 흐름을 확인합니다.',
        Story: LoginStory,
      },
    ],
  },
  {
    id: 'primitives',
    label: 'Primitives',
    stories: [
      {
        id: 'accordion',
        label: 'Accordion',
        description: '제목을 눌러 세로로 쌓인 내용 패널을 펼치거나 접습니다.',
        Story: AccordionStory,
      },
      {
        id: 'alert-dialog',
        label: 'Alert Dialog',
        description:
          '작업을 진행하기 전에 사용자가 명시적으로 선택해야 하는 확인 창입니다.',
        Story: AlertDialogStory,
      },
      {
        id: 'autocomplete',
        label: 'Autocomplete',
        description:
          '자유롭게 입력하면서 검색어에 맞는 추천 항목을 확인하는 입력창입니다.',
        Story: AutocompleteStory,
      },
      {
        id: 'avatar',
        label: 'Avatar',
        description:
          '로딩 상태에 따라 이미지, 이니셜 또는 BlurHash 미리보기를 표시합니다.',
        Story: AvatarStory,
      },
      {
        id: 'button',
        label: 'Button',
        description: 'Boutlet의 표현 방식, 색상, 크기를 적용하는 기본 동작 버튼입니다.',
        Story: ButtonStory,
      },
      {
        id: 'carousel',
        label: 'Carousel',
        description:
          '슬라이드 수, 드래그·키보드 이동, 위치 표시와 제어·비제어 사용을 확인합니다.',
        Story: CarouselStory,
      },
      {
        id: 'checkbox',
        label: 'Checkbox',
        description:
          '기본 폼 입력과 연결된 체크박스로 선택, 해제, 부분 선택을 표시합니다.',
        Story: CheckboxStory,
      },
      {
        id: 'checkbox-group',
        label: 'Checkbox Group',
        description:
          '여러 체크박스의 선택을 문자열 배열로 관리하며, 전체 선택 기능을 추가할 수 있습니다.',
        Story: CheckboxGroupStory,
      },
      {
        id: 'collapsible',
        label: 'Collapsible',
        description: '접근성을 지원하는 버튼으로 하나의 내용 패널을 펼치거나 접습니다.',
        Story: CollapsibleStory,
      },
      {
        id: 'combobox',
        label: 'Combobox',
        description: '항목을 검색해 하나 또는 여러 개를 선택하고 선택 상태를 유지합니다.',
        Story: ComboboxStory,
      },
      {
        id: 'date-picker',
        label: 'Date Picker',
        description: '달력으로 날짜를 고르고 UTC 시각을 함께 입력하는 날짜 선택기입니다.',
        Story: DatePickerStory,
      },
      {
        id: 'dialog',
        label: 'Dialog',
        description:
          '모달 여부, 내용 조합, 포커스 관리와 외부 열기 버튼을 지원하는 다이얼로그입니다.',
        Story: DialogStory,
      },
      {
        id: 'drawer',
        label: 'Drawer',
        description:
          '화면 가장자리에서 열리며 스와이프, 고정 높이, 중첩 패널과 가상 키보드를 지원합니다.',
        Story: DrawerStory,
      },
      {
        id: 'field',
        label: 'Field',
        description: '입력 요소에 접근성 레이블, 설명, 유효성 검사를 연결합니다.',
        Story: FieldStory,
      },
      {
        id: 'fieldset',
        label: 'Fieldset',
        description: '관련 입력 항목을 접근성을 갖춘 하나의 그룹 제목으로 묶습니다.',
        Story: FieldsetStory,
      },
      {
        id: 'form',
        label: 'Form',
        description: '유효성 검사, 제출, 서버 오류 표시를 통합하는 기본 폼입니다.',
        Story: FormStory,
      },
      {
        id: 'input',
        label: 'Input',
        description:
          'Boutlet의 크기와 입력 상태 스타일을 적용한 기본 텍스트 입력창입니다.',
        Story: InputStory,
      },
      {
        id: 'menu',
        label: 'Menu',
        description:
          '선택 항목, 하위 팝업, 타입이 지정된 외부 열기 버튼을 지원하는 동작 메뉴입니다.',
        Story: MenuStory,
      },
      {
        id: 'meter',
        label: 'Meter',
        description: '정해진 숫자 범위 안의 측정값을 읽기 전용으로 표시합니다.',
        Story: MeterStory,
      },
      {
        id: 'number-field',
        label: 'Number Field',
        description: '숫자 형식, 증감 버튼과 드래그 조절을 지원하는 숫자 입력창입니다.',
        Story: NumberFieldStory,
      },
      {
        id: 'otp-field',
        label: 'OTP Field',
        description:
          '여러 칸으로 나눈 인증 코드 입력창으로 붙여넣기, 문자 검사와 완료 시 제출을 지원합니다.',
        Story: OTPFieldStory,
      },
      {
        id: 'popover',
        label: 'Popover',
        description:
          '기준 요소에 연결된 팝오버로 모달, 마우스 올리기와 외부 열기 버튼을 지원합니다.',
        Story: PopoverStory,
      },
      {
        id: 'preview-card',
        label: 'Preview Card',
        description:
          '링크에 마우스를 올리거나 포커스를 이동하면 대상 정보를 카드로 미리 보여줍니다.',
        Story: PreviewCardStory,
      },
      {
        id: 'progress',
        label: 'Progress',
        description:
          '진행률을 알거나 알 수 없는 작업 상태를 접근성 설명과 함께 표시합니다.',
        Story: ProgressStory,
      },
      {
        id: 'radio',
        label: 'Radio',
        description: '기본 폼 및 키보드 동작을 지원하는 단일 선택 그룹입니다.',
        Story: RadioStory,
      },
      {
        id: 'scroll-area',
        label: 'Scroll Area',
        description:
          '기본 스크롤 동작에 맞춤 스크롤바와 넘치는 방향의 가장자리 흐림을 더합니다.',
        Story: ScrollAreaStory,
      },
      {
        id: 'select',
        label: 'Select',
        description: '개별 구성 요소를 조합해 만드는 접근성을 갖춘 단일 선택 입력입니다.',
        Story: SelectStory,
      },
      {
        id: 'separator',
        label: 'Separator',
        description: '가로 또는 세로 콘텐츠 그룹을 의미적으로 구분하는 구분선입니다.',
        Story: SeparatorStory,
      },
      {
        id: 'skeleton',
        label: 'Skeleton',
        description:
          'Boutlet의 배경, 모양과 애니메이션으로 콘텐츠가 로딩 중임을 표시합니다.',
        Story: SkeletonStory,
      },
      {
        id: 'slider',
        label: 'Slider',
        description:
          '하나 이상의 손잡이로 값을 조절하며, 키보드로도 정밀하게 제어할 수 있습니다.',
        Story: SliderStory,
      },
      {
        id: 'switch',
        label: 'Switch',
        description: '기본 폼 입력과 연결되어 설정을 즉시 켜거나 끄는 스위치입니다.',
        Story: SwitchStory,
      },
      {
        id: 'table',
        label: 'Table',
        description:
          '네이티브 표 요소, 열 정렬 버튼과 페이지 이동을 조합해 목록을 표시합니다.',
        Story: TableStory,
      },
      {
        id: 'tabs',
        label: 'Tabs',
        description:
          '키보드로 관련 패널을 전환하고 선택 표시와 콘텐츠에 전환 효과를 적용합니다.',
        Story: TabsStory,
      },
      {
        id: 'text-area',
        label: 'Text Area',
        description:
          'Input과 같은 스타일을 사용하고 Base UI Field에 연결되는 여러 줄 입력창입니다.',
        Story: TextAreaStory,
      },
      {
        id: 'toast',
        label: 'Toast',
        description:
          '알림을 쌓거나 기준 요소 옆에 표시하며, 동작 버튼·내용 갱신·스와이프 닫기를 지원합니다.',
        Story: ToastStory,
      },
      {
        id: 'toggle',
        label: 'Toggle',
        description:
          '눌림 상태를 내부 또는 외부에서 관리하는 접근성을 갖춘 토글 버튼입니다.',
        Story: ToggleStory,
      },
      {
        id: 'toggle-group',
        label: 'Toggle Group',
        description:
          '공통 스타일과 키보드 탐색을 사용하는 단일·다중 선택 토글 그룹입니다.',
        Story: ToggleGroupStory,
      },
      {
        id: 'toolbar',
        label: 'Toolbar',
        description:
          '버튼, 토글, 링크, 팝업 열기 버튼과 입력창을 가로 또는 세로로 묶는 도구 모음입니다.',
        Story: ToolbarStory,
      },
      {
        id: 'tooltip',
        label: 'Tooltip',
        description:
          '표시 지연을 공유하고 외부 버튼 연결과 화면 경계를 고려한 위치 조절을 지원하는 보조 설명입니다.',
        Story: TooltipStory,
      },
    ],
  },
  postComponentGroup,
] as const satisfies readonly ComponentGroupDefinition[];

export const defaultComponentGroup = componentCatalog[0];
export const defaultComponentStory = defaultComponentGroup.stories[0];
export const defaultComponentPath = getComponentPath(
  defaultComponentGroup.id,
  defaultComponentStory.id,
);

export function getComponentPath(groupId: string, componentId: string) {
  return `/__bui/${groupId}/${componentId}`;
}

export function findComponentGroup(groupId: string | undefined) {
  return componentCatalog.find((group) => group.id === groupId);
}

export function findComponentStory(
  group: ComponentGroupDefinition,
  componentId: string | undefined,
) {
  return group.stories.find((story) => story.id === componentId);
}
