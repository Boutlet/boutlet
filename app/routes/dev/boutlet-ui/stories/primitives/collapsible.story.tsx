import { useState } from 'react';

import {
  Collapsible,
  type CollapsibleChangeEventReason,
  CollapsibleContent,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '~/components/ui/primitives/collapsible';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

export function CollapsibleStory() {
  const [open, setOpen] = useState(true);
  const [reason, setReason] = useState<CollapsibleChangeEventReason>('none');

  return (
    <>
      <StorySection
        title="열림 상태 제어"
        description="루트에서 열림 상태를 관리하며, Base UI 이벤트 정보로 상태가 변경된 이유를 확인할 수 있습니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-lg gap-3">
            <Collapsible
              open={open}
              onOpenChange={(nextOpen, eventDetails) => {
                setOpen(nextOpen);
                setReason(eventDetails.reason);
              }}
            >
              <CollapsibleTrigger>
                포트폴리오 위험 점수가 왜 바뀌었나요?
              </CollapsibleTrigger>
              <CollapsiblePanel>
                <CollapsibleContent>
                  지난 24시간 동안 비트코인의 변동성이 커졌고, 포트폴리오의 특정 자산
                  집중도도 높아졌습니다.
                </CollapsibleContent>
              </CollapsiblePanel>
            </Collapsible>

            <div className="flex items-center justify-between px-1 text-xs">
              <span className="text-muted-foreground">현재 상태</span>
              <span className="font-semibold text-foreground">
                {open ? '열림' : '닫힘'} · {reason === 'none' ? '변경 없음' : reason}
              </span>
            </div>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="내용 유지와 비활성 상태"
        description="Base UI 옵션으로 닫힌 패널을 DOM에 유지하거나 열기 동작을 비활성화할 수 있습니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-lg gap-4">
            <Collapsible defaultOpen>
              <CollapsibleTrigger>계정 복구 정보 유지</CollapsibleTrigger>
              <CollapsiblePanel keepMounted>
                <CollapsibleContent>
                  <code className="font-mono text-xs text-foreground">keepMounted</code>{' '}
                  옵션은 패널을 DOM에 유지합니다. 숨김 상태와 전환 효과는 Base UI가
                  관리합니다.
                </CollapsibleContent>
              </CollapsiblePanel>
            </Collapsible>

            <Collapsible disabled>
              <CollapsibleTrigger>열 수 없는 패널</CollapsibleTrigger>
              <CollapsiblePanel>
                <CollapsibleContent>이 내용은 열 수 없습니다.</CollapsibleContent>
              </CollapsiblePanel>
            </Collapsible>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
