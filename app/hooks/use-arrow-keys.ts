import { useCallback, useEffect, useRef, useState } from 'react';

const ARROW_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const ENTER_KEY = 'Enter';
const FOCUSABLE_ELEMENTS = ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'];

export enum ArrowDirection {
  UP = 'up',
  DOWN = 'down',
  LEFT = 'left',
  RIGHT = 'right',
}

export interface ArrowKeyHandler {
  handleArrowKey: (direction: ArrowDirection) => void;
  handleEnterKey?: () => void;
  handleEscapeKey?: () => void;
}

export default function useArrowKeys(handler: ArrowKeyHandler) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [preventMouseEnter, setPreventMouseEnter] = useState(false);
  const isContainerActive = useCallback(() => {
    const activeElement = document.activeElement;
    if (containerRef.current) {
      const container = containerRef.current;
      if (!container || !activeElement) return false;
      return container === activeElement || container.contains(activeElement);
    }
    return true;
  }, [containerRef]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // 입력 요소에서는 단축키 비활성화
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement ||
        (event.target as HTMLElement).contentEditable === 'true'
      ) {
        return;
      }

      // focusable 요소가 아닌 경우에만 단축키 작동
      if (FOCUSABLE_ELEMENTS.includes(document.activeElement?.tagName)) {
        return;
      }

      // role 체크
      if (
        document.activeElement?.getAttribute('role') === 'textbox' ||
        document.activeElement?.getAttribute('role') === 'combobox'
      ) {
        return;
      }

      // 방향키
      if (ARROW_KEYS.includes(event.key) && isContainerActive()) {
        event.preventDefault();
        setPreventMouseEnter(true);
        switch (event.key) {
          case 'ArrowUp':
            handler.handleArrowKey(ArrowDirection.UP);
            break;
          case 'ArrowDown':
            handler.handleArrowKey(ArrowDirection.DOWN);
            break;
          case 'ArrowLeft':
            handler.handleArrowKey(ArrowDirection.LEFT);
            break;
          case 'ArrowRight':
            handler.handleArrowKey(ArrowDirection.RIGHT);
            break;
        }
      }

      // Enter 키
      if (event.key === ENTER_KEY && isContainerActive()) {
        event.preventDefault();
        handler.handleEnterKey?.();
      }

      // Escape 키
      if (event.key === 'Escape' && isContainerActive()) {
        event.preventDefault();
        handler.handleEscapeKey?.();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousemove', () => setPreventMouseEnter(false));
    return () => document.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef]);

  return [containerRef, preventMouseEnter] as const;
}
