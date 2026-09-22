import { Separator } from '~/components/ui/primitives/separator';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

export function SeparatorStory() {
  return (
    <StorySection
      title="방향별 구분선"
      description="기본값은 가로 구분선입니다. 세로 구분선은 flex 또는 grid의 교차축을 따라 늘어납니다."
    >
      <PreviewCanvas>
        <div className="mx-auto grid w-full max-w-xl gap-10">
          <div>
            <p className="text-sm font-semibold text-foreground">계정</p>
            <p className="mt-1 text-xs text-muted-foreground">
              프로필과 보안 설정을 관리합니다.
            </p>
            <Separator className="my-4" />
            <p className="text-sm font-semibold text-foreground">알림</p>
            <p className="mt-1 text-xs text-muted-foreground">
              받아 볼 제품 소식을 선택합니다.
            </p>
          </div>

          <div className="flex h-5 items-center justify-center gap-4 text-sm font-medium">
            <span>개요</span>
            <Separator orientation="vertical" />
            <span>활동</span>
            <Separator orientation="vertical" />
            <span>설정</span>
          </div>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
