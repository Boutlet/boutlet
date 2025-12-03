import { useEffect, useRef, useState } from 'react';

import { cn } from '~/lib/utils';

type SvgBadgeTextProps = {
  x: number;
  y: number;
  text: string | number;
  className?: string;
  padX?: number; // 가로 패딩(px)
  padY?: number; // 세로 패딩(px)
  bg?: string; // 배경색
  fg?: string; // 텍스트 색
  rx?: number; // 모서리 둥글기
  stroke?: string; // 테두리색(옵션)
  strokeWidth?: number; // 테두리 두께
};

export function SvgBadgeText({
  x,
  y,
  text,
  className,
  padX = 6,
  padY = 3,
  bg = 'hsl(var(--muted))',
  fg = 'hsl(var(--muted-foreground))',
  rx = 6,
  stroke,
  strokeWidth = 1,
}: SvgBadgeTextProps) {
  const textRef = useRef<SVGTextElement>(null);
  const [bbox, setBBox] = useState<DOMRect | null>(null);

  // 텍스트 렌더 후 실제 크기 측정
  useEffect(() => {
    if (textRef.current) setBBox(textRef.current.getBBox());
  }, [text, className, padX, padY, x, y]);

  const rectProps = bbox && {
    x: bbox.x - padX,
    y: bbox.y - padY,
    width: bbox.width + padX * 2,
    height: bbox.height + padY * 2,
  };

  return (
    <g pointerEvents="none">
      {/* 배경 사각형 */}
      {rectProps && (
        <rect
          {...rectProps}
          rx={rx}
          fill={bg}
          stroke={stroke}
          strokeWidth={stroke ? strokeWidth : 0}
        />
      )}

      {/* 텍스트 (중앙 정렬 기준선) */}
      <text
        ref={textRef}
        x={x}
        y={y}
        dominantBaseline="middle"
        textAnchor="start"
        fill={fg}
        className={cn('text-[11px] tabular-nums', className)}
      >
        {String(text)}
      </text>
    </g>
  );
}
