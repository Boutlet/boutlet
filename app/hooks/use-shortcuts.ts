import { useEffect, useMemo } from 'react';

interface Shortcut {
  shiftKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  key: string;
  action: () => void;
  description: string;
}

export function useShortcuts() {
  const shortcuts: Shortcut[] = useMemo(
    () => [
      // 슬래시(/)
      {
        key: '/',
        action: () => {
          // globalSearch.handleOpenChange(true);
        },
        description: 'SideBar 검색 패널 열기',
      },
      // ESC
      {
        key: 'Escape',
        action: () => {
          // sideBar?.closeTab();
        },
        description: '모두 닫기',
      },
    ],
    [],
  );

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

      shortcuts.forEach(({ key, metaKey, ctrlKey, shiftKey, altKey, action }) => {
        const keyMatch = event.key === key;
        const metaMatch = !!metaKey === (event.metaKey || event.ctrlKey);
        const ctrlMatch = !!ctrlKey === event.ctrlKey;
        const shiftMatch = !!shiftKey === event.shiftKey;
        const altMatch = !!altKey === event.altKey;

        if (keyMatch && metaMatch && ctrlMatch && shiftMatch && altMatch) {
          event.preventDefault();
          action();
        }
      });
    };

    // ? Debug
    // document.addEventListener('keydown', (e) => {
    //   console.log(`Key pressed: ${e.key}`);
    // });

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts]);

  return { shortcuts };
}
