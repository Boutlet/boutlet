import { GripVertical } from 'lucide-react';
import { type MouseEventHandler, useCallback, useEffect, useRef, useState } from 'react';

import { cn } from '~/lib/utils';

export const useResizable = (
  baseWidth: number,
  options?: { min?: number; max?: number; position?: 'left' | 'right' },
) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(baseWidth);
  const [isResizing, setIsResizing] = useState(false);

  const handleMouseDown = useCallback((e: MouseEvent) => {
    setIsResizing(true);
    e.preventDefault();
  }, []);

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isResizing || !containerRef.current) return;

      const containerRect = containerRef.current.getBoundingClientRect();
      let newWidth: number;

      // position에 따라 계산 방식 변경
      if (options?.position === 'right') {
        // 오른쪽 position인 경우: 오른쪽 끝에서부터의 거리로 계산
        newWidth = containerRect.right - e.clientX;
      } else {
        // 왼쪽 position인 경우 (기본값): 왼쪽 끝에서부터의 거리로 계산
        newWidth = e.clientX - containerRect.left;
      }

      // 최소/최대 너비 제한
      const minWidth = options?.min ?? 0;
      const maxWidth = options?.max ?? containerRect.width;

      if (newWidth >= minWidth && newWidth <= maxWidth) {
        setWidth(newWidth);
      }
    },
    [isResizing, options?.min, options?.max, options?.position],
  );

  const handleMouseUp = useCallback(() => {
    setIsResizing(false);
  }, []);

  // 전역 마우스 이벤트 등록
  useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, handleMouseMove, handleMouseUp]);

  return { containerRef, isResizing, width, handleMouseDown };
};

interface ResizableProps {
  isResizing: boolean;
  onMouseDown: (e: MouseEvent) => void;
  className?: string;
}

export const ResizeHandle = ({ isResizing, onMouseDown, className }: ResizableProps) => {
  const [isHover, setIsHover] = useState(false);
  return (
    <div
      role="presentation"
      onMouseDown={onMouseDown as unknown as MouseEventHandler<HTMLDivElement>}
      onMouseEnter={() => setIsHover(true)}
      onMouseLeave={() => setIsHover(false)}
      className={cn(
        'relative flex h-full w-[9px] cursor-col-resize items-center justify-center select-none',
        'mx-[-4px] before:h-full before:w-[1px] before:bg-border before:content-[""]',
        'duration-100 before:transition-colors hover:before:bg-primary',
        { 'before:bg-primary': isResizing },
        className,
      )}
    >
      {(isResizing || isHover) && (
        <GripVertical className="absolute z-1 h-[14px] w-[10px] rounded-sm bg-primary px-[0.5px] py-[2px] text-primary-foreground" />
      )}
    </div>
  );
};
