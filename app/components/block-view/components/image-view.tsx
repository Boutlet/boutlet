/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useRef, useState } from 'react';
import { Blurhash } from 'react-blurhash';

import { Skeleton } from '~/components/ui/skeleton';
import type {
  ImageBlock,
  SocialBlock,
  SocialImage,
} from '~/lib/social-note/types/social-block';
import { cn } from '~/lib/utils';

import { renderInline } from './inline-view';

type ImgCandidate = { url: string; w: number };

export function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max);
}

function getImageCandidates(image: SocialImage): ImgCandidate[] {
  const out: ImgCandidate[] = [];

  if (image.previewUrl) out.push({ url: image.previewUrl, w: 240 });
  if (image.smallUrl) out.push({ url: image.smallUrl, w: 480 });
  if (image.mediumUrl) out.push({ url: image.mediumUrl, w: 720 });
  if (image.largeUrl) out.push({ url: image.largeUrl, w: 1080 });
  if (image.xLargeUrl) out.push({ url: image.xLargeUrl, w: 1440 });

  // original은 src fallback/풀스크린 우선용
  if (image.originalUrl) {
    out.push({ url: image.originalUrl, w: image.width ?? 2000 });
  }

  // url 중복 제거 + w 오름차순
  const map = new Map<string, ImgCandidate>();
  for (const c of out) {
    const prev = map.get(c.url);
    if (!prev || c.w > prev.w) map.set(c.url, c);
  }
  return Array.from(map.values()).sort((a, b) => a.w - b.w);
}

// targetW 이상 중 최소, 없으면 최대
function pickBestSrc(cands: ImgCandidate[], targetW: number): string {
  const over = cands.find((c) => c.w >= targetW);
  return (over ?? cands[cands.length - 1])?.url ?? '';
}

function buildSizes(targetW?: number) {
  if (targetW && targetW > 0) return `${Math.round(targetW)}px`;
  return '(max-width: 720px) 100vw, 720px';
}

export const ImageBlockView: React.FC<{
  block: ImageBlock & SocialBlock;
  onFullscreen: (url: string) => void;
  onSignPaywallContents?: (key?: string) => void;
  maxH?: number;
  className?: string;
}> = ({ block, onFullscreen, onSignPaywallContents, maxH = 400, className }) => {
  const { image, alt, caption, align, style } = block;
  const [loaded, setLoaded] = useState(false);

  const cands = getImageCandidates(image);

  // width 결정:
  // - 지정 시: 그 값을 720 상한으로
  // - 미지정: 720을 기본 폭으로 (피드에서 너무 커지는 것 방지)
  const targetW = style?.width ? clamp(style.width, 1, 720) : 720;

  // height 정책:
  // - 메타(width/height)가 있을 때만 비율로 계산해서 500 초과 시 cover
  // - 메타 없으면 무조건 h-auto (cover 적용 안 함)
  const hasRatioMeta =
    typeof image.width === 'number' &&
    typeof image.height === 'number' &&
    image.width > 0 &&
    image.height > 0;

  const ratio = hasRatioMeta ? image.height / image.width : undefined;
  const naturalH = ratio ? targetW * ratio : undefined;
  const shouldCover = typeof naturalH === 'number' && naturalH > maxH;

  // srcSet/sizes
  const src = pickBestSrc(cands, targetW);
  const srcSet =
    cands.length > 0 ? cands.map((c) => `${c.url} ${c.w}w`).join(', ') : undefined;
  const sizes = buildSizes(style?.width ? targetW : undefined);

  // 풀스크린은 원본 우선
  const fullscreenSrc = image.originalUrl ?? cands[cands.length - 1]?.url ?? src;

  // 컨테이너 크기(레이아웃 쉬프트 방지)
  // - cover: height 고정 500
  // - 비-cover + ratio메타: aspectRatio로 높이 확보
  // - 비-cover + 메타없음: 높이 예측 불가(이 경우는 완벽 CLS 불가)
  const wrapperStyle: React.CSSProperties = {
    width: `${targetW}px`,
    maxWidth: '100%',
    ...(shouldCover
      ? { height: `${maxH}px` }
      : hasRatioMeta
        ? { aspectRatio: `${image.width}/${image.height}` } // modern browsers
        : {}),
  };

  // 에러 발생시 Signed URL 재요청 (최대 2회)
  const errorCount = useRef(0);
  const handleError = () => {
    if (errorCount.current > 1) {
      setLoaded(true);
      return;
    }
    onSignPaywallContents?.();
    errorCount.current += 1;
  };

  return (
    <figure
      className={cn(
        'my-4 flex w-full',
        {
          'justify-center': align === 'center',
          'justify-end': align === 'right',
        },
        className,
      )}
    >
      <div className="max-w-full">
        <div
          className={cn(
            'relative overflow-hidden rounded-lg',
            'cursor-zoom-in',
            // ratio 메타가 없고 cover도 아니면 높이 미정이므로 배경색 정도만
            !shouldCover && !hasRatioMeta && 'bg-muted',
          )}
          style={wrapperStyle}
          onClick={(e) => {
            e.stopPropagation();
            onFullscreen(fullscreenSrc);
          }}
        >
          {/* Placeholder: Blurhash (이미지 로드 전만 표시) */}
          {!loaded && (
            <div className="absolute inset-0">
              {image.blurhash ? (
                <Blurhash
                  hash={image.blurhash}
                  width="100%"
                  height="100%"
                  // punch는 취향. 살짝 올리면 더 선명
                  punch={1}
                />
              ) : (
                <Skeleton className="h-full w-full" />
              )}
            </div>
          )}
          {/* 실제 이미지: 로드 전엔 투명 처리 -> 로드 완료 시 fade-in */}
          <img
            src={src}
            srcSet={srcSet}
            sizes={srcSet ? sizes : undefined}
            alt={alt ?? ''}
            loading="lazy"
            draggable={false}
            onLoad={() => setLoaded(true)}
            onError={handleError}
            className={cn(
              'relative z-1 block w-full transition-opacity duration-300 select-none',
              loaded ? 'opacity-100' : 'opacity-0',
              shouldCover ? 'h-full object-cover object-center' : 'h-auto',
            )}
          />
        </div>
        {caption && caption.length > 0 && (
          <figcaption className="mt-2 text-center text-sm text-muted-foreground">
            {renderInline(caption)}
          </figcaption>
        )}
      </div>
    </figure>
  );
};
