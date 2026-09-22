import { UserRoundIcon } from 'lucide-react';
import { useState } from 'react';

import {
  Avatar,
  AvatarBlurhash,
  type AvatarProps,
  type ImageLoadingStatus,
} from '~/components/ui/primitives/avatar';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type AvatarSize = NonNullable<AvatarProps['size']>;

const loadingStatusLabels: Record<ImageLoadingStatus, string> = {
  idle: '대기 중',
  loading: '불러오는 중',
  loaded: '불러오기 완료',
  error: '불러오기 실패',
};

const sizeOptions = [
  { label: '매우 작게 (2XS)', value: '2xs' },
  { label: '아주 작게 (XS)', value: 'xs' },
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
  { label: '아주 크게 (XL)', value: 'xl' },
  { label: '매우 크게 (2XL)', value: '2xl' },
] as const satisfies readonly { label: string; value: AvatarSize }[];

export function AvatarStory() {
  const [size, setSize] = useState<AvatarSize>('md');
  const [loadingStatus, setLoadingStatus] = useState<ImageLoadingStatus>('idle');

  return (
    <>
      <StorySection
        title="이미지 로딩"
        description="Base UI가 로딩 상태를 관리하며, 이미지를 모두 불러온 뒤 대체 표시를 이미지로 바꿉니다."
      >
        <StoryControls>
          <StorySelectControl<AvatarSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto flex w-fit flex-col items-center gap-3">
            <Avatar
              size={size}
              src="/boutlet.png"
              alt="Boutlet 앱 아이콘"
              width={64}
              height={64}
              delay={150}
              fallback="B"
              onLoadingStatusChange={setLoadingStatus}
            />
            <span className="rounded-full bg-neutral-soft px-2.5 py-1 text-[11px] font-semibold text-neutral-text">
              {loadingStatusLabels[loadingStatus]}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="이미지 대신 표시할 내용"
        description="이미지를 표시할 수 없을 때 이니셜, 아이콘 또는 BlurHash 미리보기를 보여줄 수 있습니다."
      >
        <PreviewCanvas>
          <div className="mx-auto flex flex-wrap items-center justify-center gap-5">
            <Avatar size="lg" fallback="SJ" />

            <Avatar
              size="lg"
              role="img"
              aria-label="프로필 이미지를 표시할 수 없습니다"
              src="/__bui/missing-avatar.png"
              alt=""
              fallback={<UserRoundIcon aria-hidden="true" className="size-5" />}
            />

            <Avatar
              size="lg"
              role="img"
              aria-label="BlurHash 프로필 미리보기"
              src="/__bui/missing-blurhash-avatar.png"
              alt=""
              fallback={<AvatarBlurhash hash="LKO2?U%2Tw=w]~RBVZRi};RPxuwH" />}
            />
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="크기별 예시"
        description="좁은 목록부터 프로필 헤더까지 사용할 수 있도록 Boutlet 아바타 크기를 7단계로 제공합니다."
      >
        <PreviewCanvas>
          <div className="mx-auto flex flex-wrap items-end justify-center gap-3">
            {sizeOptions.map((option) => (
              <Avatar key={option.value} size={option.value} fallback="BU" />
            ))}
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
