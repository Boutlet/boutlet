/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useMemo, useState } from 'react';
import { Blurhash } from 'react-blurhash';

import type { ImageBlock, InlineNode } from '~/common/types/post-blocks-v1.types';
import { Skeleton } from '~/components/ui/skeleton';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import type { RenderFilesById } from '../types/post-renderer.types';
import { PostInlineRenderer } from './post-inline-renderer';

type ImgCandidate = {
  url: string;
  w: number;
};

function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max);
}

// 파일 정보에서 이미지 후보군 생성
function getImageCandidates(file?: RenderFilesById[string]): ImgCandidate[] {
  const out: ImgCandidate[] = [];
  const variants = file?.renderCache?.imageVariants;
  const original = file?.renderCache?.original;
  if (variants?.small?.url) {
    out.push({
      url: variants.small.url,
      w: variants.small.width ?? 360,
    });
  }
  if (variants?.medium?.url) {
    out.push({
      url: variants.medium.url,
      w: variants.medium.width ?? 720,
    });
  }
  if (variants?.large?.url) {
    out.push({
      url: variants.large.url,
      w: variants.large.width ?? 1200,
    });
  }
  if (variants?.xlarge?.url) {
    out.push({
      url: variants.xlarge.url,
      w: variants.xlarge.width ?? 1920,
    });
  }
  if (original?.url || file?.publicUrl) {
    out.push({
      url: original?.url || file?.publicUrl || '',
      w: original?.width ?? 2000,
    });
  }
  const deduped = new Map<string, ImgCandidate>();
  for (const item of out) {
    if (!item.url) continue;
    const prev = deduped.get(item.url);
    if (!prev || item.w > prev.w) {
      deduped.set(item.url, item);
    }
  }
  return Array.from(deduped.values()).sort((a, b) => a.w - b.w);
}

// 최적의 이미지 소스 선택
function pickBestSrc(candidates: ImgCandidate[], targetW: number) {
  if (candidates.length === 0) return '';
  const over = candidates.find((item) => item.w >= targetW);
  return (over ?? candidates[candidates.length - 1])?.url ?? '';
}

// 주어진 너비에 맞는 sizes 속성 생성
function buildSizes(targetW?: number) {
  if (targetW && targetW > 0) {
    return `${Math.round(targetW)}px`;
  }
  return '(max-width: 768px) 100vw, 720px';
}

// 이미지 메타 정보 추출
function resolveImageMeta(file?: RenderFilesById[string]) {
  const original = file?.renderCache?.original;
  const variants = file?.renderCache?.imageVariants;
  return {
    originalUrl: original?.url || file?.publicUrl || null,
    blurhash: original?.blurhash || null,
    width:
      original?.width ||
      variants?.xlarge?.width ||
      variants?.large?.width ||
      variants?.medium?.width ||
      variants?.small?.width ||
      null,
    height:
      original?.height ||
      variants?.xlarge?.height ||
      variants?.large?.height ||
      variants?.medium?.height ||
      variants?.small?.height ||
      null,
  };
}

export function PostImageBlock({
  block,
  filesById,
  onImageFullscreen,
  onRefreshFile,
  maxHeight,
  fitWithinMaxHeight = false,
  className,
  captionLocalizedNodes,
  captionPlainText,
}: {
  block: ImageBlock;
  filesById?: RenderFilesById;
  onImageFullscreen?: ({ url, fileId }: { url: string; fileId: string }) => void;
  onRefreshFile?: (fileId: string) => Promise<void> | void;
  maxHeight?: number;
  fitWithinMaxHeight?: boolean;
  className?: string;
  captionLocalizedNodes?: InlineNode[] | null;
  captionPlainText?: string | null;
}) {
  const { t } = useRootLoaderData();
  const file = filesById?.[block.fileId];

  // 이미지 로드, 새로고침 상태 관리
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  // 이미지 후보군과 메타 정보 계산
  const candidates = useMemo(() => getImageCandidates(file), [file]);
  const meta = useMemo(() => resolveImageMeta(file), [file]);

  // 이미지 크기 계산
  const hasRatioMeta =
    typeof meta.width === 'number' &&
    typeof meta.height === 'number' &&
    meta.width > 0 &&
    meta.height > 0;

  // 요청된 너비, 비율, maxHeight 등을 고려하여 최종적으로 사용할 이미지 너비 계산
  const requestedW = block.props?.width || meta.width || 720;
  const baseTargetW = clamp(requestedW, 1, Math.max(requestedW, 1));
  const ratio = hasRatioMeta ? meta.height! / meta.width! : undefined;
  const naturalH = ratio ? baseTargetW * ratio : undefined;

  // 이미지가 maxHeight를 초과하는지 여부 계산
  const exceedsMaxHeight =
    typeof maxHeight === 'number' &&
    maxHeight > 0 &&
    typeof naturalH === 'number' &&
    naturalH > maxHeight;

  // maxHeight를 넘고, fitWithinMaxHeight=true면 높이에 맞춰 width까지 축소
  const fittedTargetW =
    exceedsMaxHeight && fitWithinMaxHeight && hasRatioMeta
      ? Math.max(1, Math.floor(maxHeight! / ratio!))
      : baseTargetW;

  // 최종적으로 사용할 이미지 너비는 요청된 너비를 기본으로 하되, maxHeight 제약 조건에 따라 조정될 수 있음
  const targetW = fittedTargetW;
  const shouldCover = exceedsMaxHeight && !fitWithinMaxHeight;
  const src = pickBestSrc(candidates, targetW);
  const srcSet =
    candidates.length > 0
      ? candidates.map((item) => `${item.url} ${item.w}w`).join(', ')
      : undefined;
  const sizes = buildSizes(
    block.props?.width || (fitWithinMaxHeight ? targetW : undefined),
  );

  // fullscreen용 이미지
  const fullscreenSrc =
    meta.originalUrl || candidates[candidates.length - 1]?.url || src || null;

  // 이미지가 없을 때 대체 UI 렌더링
  if (!src) {
    return (
      <figure className={cn('my-3 rounded-lg border bg-muted/30 p-4', className)}>
        <div className="text-sm text-muted-foreground">
          {t.sideBar.feed.media.imageNotAvailable}
        </div>
      </figure>
    );
  }

  // 이미지+캡션 컨테이너 폭 (캡션이 이미지보다 넓어져 정렬이 깨지지 않도록 동일 폭 유지)
  const containerStyle: React.CSSProperties = {
    width: block.align === 'stretch' && !fitWithinMaxHeight ? '100%' : `${targetW}px`,
    maxWidth: '100%',
  };

  // 이미지 래퍼 스타일 계산
  const wrapperStyle: React.CSSProperties = {
    ...(shouldCover
      ? { height: `${maxHeight}px` }
      : hasRatioMeta
        ? { aspectRatio: `${meta.width}/${meta.height}` }
        : {}),
  };

  return (
    <figure
      className={cn(
        'my-3 flex w-full',
        {
          'justify-center': block.align === 'center',
          'justify-end': block.align === 'right',
        },
        className,
      )}
    >
      <div
        className={cn(
          'min-w-0',
          block.align === 'stretch' && !fitWithinMaxHeight ? 'w-full' : 'max-w-full',
        )}
        style={containerStyle}
      >
        <div
          className={cn(
            'relative w-full overflow-hidden rounded-lg',
            !shouldCover && !hasRatioMeta && 'bg-muted',
            fullscreenSrc && onImageFullscreen && 'cursor-zoom-in',
          )}
          style={wrapperStyle}
          onClick={(e) => {
            if (fullscreenSrc && onImageFullscreen) {
              e.stopPropagation();
              e.preventDefault();
              onImageFullscreen({ url: fullscreenSrc, fileId: block.fileId });
            }
          }}
        >
          {/* 이미지 로딩 플레이스홀더 */}
          {!loaded && (
            <div className="absolute inset-0">
              {meta.blurhash ? (
                <Blurhash hash={meta.blurhash} width="100%" height="100%" punch={1} />
              ) : (
                <Skeleton className="h-full w-full" />
              )}
            </div>
          )}

          {/* 실제 이미지 */}
          <img
            src={src}
            srcSet={srcSet}
            sizes={srcSet ? sizes : undefined}
            alt={block.alt ?? ''}
            loading="lazy"
            draggable={false}
            onLoad={() => setLoaded(true)}
            onError={async () => {
              if (refreshing) return setLoaded(true);
              if (retryCount >= 1) return setLoaded(true);
              if (!file?.id || !onRefreshFile) return setLoaded(true);
              try {
                setRefreshing(true);
                await onRefreshFile(file.id);
                setRetryCount((prev) => prev + 1);
              } catch (error) {
                console.error('Failed to refresh signed file url:', error);
              } finally {
                setRefreshing(false);
                setLoaded(true);
              }
            }}
            className={cn(
              // 'relative z-1 block w-full transition-opacity duration-300 select-none',
              'relative z-1 block w-full select-none',
              loaded ? 'opacity-100' : 'opacity-0',
              shouldCover ? 'h-full object-cover object-center' : 'h-auto',
            )}
          />
        </div>

        {/* 이미지 캡션 */}
        {block.caption?.length || captionLocalizedNodes || captionPlainText?.trim() ? (
          <figcaption className="mt-1.5 min-w-0 text-center text-[13px] wrap-break-word text-muted-foreground">
            <PostInlineRenderer
              nodes={block.caption}
              localizedNodes={captionLocalizedNodes}
              plainText={captionPlainText}
            />
          </figcaption>
        ) : null}
      </div>
    </figure>
  );
}
