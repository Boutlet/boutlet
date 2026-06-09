import { useEffect, useMemo } from 'react';

import { useGlobalSearchStore } from '~/stores/use-global-search-store';
import { SideBarPosition, SideBarTab } from '~/stores/use-side-bar-store';

import type useSideBar from './use-side-bar';

interface Shortcut {
  shiftKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  key: string;
  action: () => void;
  description: string;
}

export default function useShortcuts(sideBar?: ReturnType<typeof useSideBar>) {
  const globalSearch = useGlobalSearchStore();

  const shortcuts: Shortcut[] = useMemo(
    () => [
      // Shift + ->
      {
        shiftKey: true,
        key: 'ArrowLeft',
        action: () => sideBar?.handlePositionChange(SideBarPosition.LEFT),
        description: 'SideBar를 왼쪽 위치으로',
      },
      // Shift + <-
      {
        shiftKey: true,
        key: 'ArrowRight',
        action: () => sideBar?.handlePositionChange(SideBarPosition.RIGHT),
        description: 'SideBar를 오른쪽 위치으로',
      },
      // F2
      {
        key: 'F2',
        action: () => {
          sideBar?.handleTabChange(SideBarTab.FEED);
        },
        description: 'SideBar 피드 패널 열기',
      },
      // F3
      {
        key: 'F3',
        action: () => {
          sideBar?.handleTabChange(SideBarTab.AI);
        },
        description: 'SideBar AI 패널 열기',
      },
      // F4
      {
        key: 'F4',
        action: () => {
          sideBar?.handleTabChange(SideBarTab.ALERT);
        },
        description: 'SideBar 알림 패널 열기',
      },
      // 슬래시(/)
      {
        key: '/',
        action: () => {
          globalSearch.handleOpenChange(true);
        },
        description: 'SideBar 검색 패널 열기',
      },
      // ESC
      {
        key: 'Escape',
        action: () => {
          sideBar?.closeTab();
        },
        description: '모두 닫기',
      },
    ],
    [globalSearch, sideBar],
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
