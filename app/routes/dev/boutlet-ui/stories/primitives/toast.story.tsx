import { BellIcon, CheckIcon, CopyIcon, RefreshCwIcon } from 'lucide-react';
import { useRef, useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import {
  createToastManager,
  ToastProvider,
  type ToastRootProps,
  useToast,
} from '~/components/ui/primitives/toast';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type ToastAppearance = NonNullable<ToastRootProps['appearance']>;
type ToastSize = NonNullable<ToastRootProps['size']>;
type ToastTone = NonNullable<ToastRootProps['tone']>;

const stackedStoryManager = createToastManager();
const deduplicatedStoryManager = createToastManager();
const anchoredStoryManager = createToastManager();
const deduplicatedToastId = 'bui-deduplicated-save';

const appearanceOptions = [
  { label: '채움', value: 'solid' },
  { label: '옅은 배경', value: 'soft' },
  { label: '테두리', value: 'outline' },
] as const satisfies readonly { label: string; value: ToastAppearance }[];

const toneOptions = [
  { label: '중립', value: 'neutral' },
  { label: '브랜드', value: 'brand' },
  { label: '성공', value: 'success' },
  { label: '주의', value: 'warning' },
  { label: '위험', value: 'danger' },
] as const satisfies readonly { label: string; value: ToastTone }[];

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: ToastSize }[];

type StackedToastControlsProps = {
  appearance: ToastAppearance;
  size: ToastSize;
  tone: ToastTone;
};

function StackedToastControls({ appearance, size, tone }: StackedToastControlsProps) {
  const toast = useToast();

  function addToast() {
    toast.add({
      title: '시장 알림을 만들었습니다',
      description: 'BTC가 설정한 목표 가격을 넘으면 알려드립니다.',
      appearance,
      tone,
      size,
      icon: <BellIcon aria-hidden="true" />,
      actionProps: {
        children: '보기',
        onClick: () => undefined,
      },
    });
  }

  function addUpdatingToast() {
    const id = toast.add({
      title: '포트폴리오 갱신 중',
      description: '최신 잔액과 시장 가격을 불러오고 있습니다.',
      appearance: 'outline',
      tone: 'neutral',
      size,
      icon: <RefreshCwIcon aria-hidden="true" className="animate-spin" />,
      timeout: 0,
    });

    window.setTimeout(() => {
      toast.update(id, {
        title: '포트폴리오를 갱신했습니다',
        description: '잔액과 가격이 최신 상태입니다.',
        appearance: 'soft',
        tone: 'brand',
        size,
        icon: <CheckIcon aria-hidden="true" />,
        timeout: 3500,
      });
    }, 1000);
  }

  function addSuccessToast() {
    toast.add({
      type: 'success',
      title: '주문 완료',
      description: '거래가 정상적으로 확인되었습니다.',
      appearance,
      size,
    });
  }

  return (
    <div className="mx-auto flex flex-wrap justify-center gap-2">
      <Button onClick={addToast}>알림 표시</Button>
      <Button appearance="soft" tone="neutral" onClick={addSuccessToast}>
        성공 유형 알림
      </Button>
      <Button appearance="outline" tone="neutral" onClick={addUpdatingToast}>
        진행 상태 변경
      </Button>
    </div>
  );
}

function AnchoredToastControl() {
  const toast = useToast();
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <Button
      ref={buttonRef}
      appearance="outline"
      tone="neutral"
      onClick={() => {
        toast.add({
          title: '주소를 복사했습니다',
          appearance: 'outline',
          tone: 'brand',
          size: 'sm',
          icon: <CopyIcon aria-hidden="true" />,
          timeout: 1800,
          positionerProps: {
            anchor: buttonRef.current,
            side: 'top',
            sideOffset: 10,
          },
        });
      }}
    >
      <CopyIcon aria-hidden="true" />
      주소 복사
    </Button>
  );
}

function DeduplicatedToastControl() {
  const toast = useToast();
  const updateCountRef = useRef(0);

  function saveDraft() {
    updateCountRef.current += 1;
    toast.add({
      id: deduplicatedToastId,
      title: '초안을 저장했습니다',
      description: `같은 알림을 ${updateCountRef.current}회 갱신했습니다.`,
      appearance: 'soft',
      tone: 'brand',
    });
  }

  return <Button onClick={saveDraft}>같은 초안 다시 저장</Button>;
}

export function ToastStory() {
  const [appearance, setAppearance] = useState<ToastAppearance>('soft');
  const [tone, setTone] = useState<ToastTone>('neutral');
  const [size, setSize] = useState<ToastSize>('md');

  return (
    <>
      <StorySection
        title="쌓이는 알림"
        description="알림은 하나의 Provider를 공유합니다. 마우스나 포커스를 올리면 펼쳐지고 F6 키로 이동할 수 있으며, 버튼이나 스와이프로 닫습니다. 표시 옵션은 타입이 지정된 BUI 알림 데이터로 전달합니다."
      >
        <StoryControls>
          <StorySelectControl<ToastAppearance>
            label="표현 방식"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<ToastTone>
            label="색상"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<ToastSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <ToastProvider
            viewportProps={{ 'aria-label': '알림' }}
            toastManager={stackedStoryManager}
            limit={4}
            timeout={5000}
          >
            <StackedToastControls appearance={appearance} tone={tone} size={size} />
          </ToastProvider>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="중복 없는 알림"
        description="같은 id로 추가하면 기존 알림의 내용과 닫힘 시간을 갱신합니다. 컴포넌트를 다시 만들지 않고 updateKey에 따라 강조 애니메이션을 다시 실행합니다."
      >
        <PreviewCanvas>
          <ToastProvider
            viewportProps={{ 'aria-label': '알림' }}
            toastManager={deduplicatedStoryManager}
            limit={2}
            timeout={5000}
          >
            <div className="mx-auto w-fit">
              <DeduplicatedToastControl />
            </div>
          </ToastProvider>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="기준 요소 옆에 표시하는 알림"
        description="전용 Provider가 Positioner와 Arrow로 조작한 요소 옆에 알림을 표시합니다. Base UI 권장 방식에 따라 쌓이는 알림과 별도의 관리자를 사용합니다."
      >
        <PreviewCanvas>
          <ToastProvider
            viewportProps={{ 'aria-label': '알림' }}
            toastManager={anchoredStoryManager}
            layout="anchored"
            limit={1}
          >
            <div className="mx-auto w-fit">
              <AnchoredToastControl />
            </div>
          </ToastProvider>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
