import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import type { ServiceDto } from '~/lib/paid-services/types';

import { cryptoTickerInsertionAnchor } from '../blocks/crypto-ticker-editor-utils';
import type { PostEditorInstance } from '../schema/post-editor-schema';
import { PaidServicePicker } from './service-picker';

export type PaidServiceEditorActions = {
  create: () => void;
  disabled: boolean;
  enabled: boolean;
};
const Context = createContext<PaidServiceEditorActions | null>(null);
export const usePaidServiceEditor = () => useContext(Context);
export function PaidServiceEditorProvider({
  editor,
  sessionViewerId,
  disabled,
  children,
}: {
  editor: PostEditorInstance;
  sessionViewerId: string;
  disabled: boolean;
  children: ReactNode;
}) {
  const [enabled, setEnabled] = useState(false);
  const [anchor, setAnchor] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/resources/paid-services/features', {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((value) => setEnabled(value.editor === true))
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const actions = useMemo(
    () => ({
      enabled,
      disabled,
      create: () => {
        if (!enabled || disabled || !editor.isEditable) return;
        setAnchor(editor.getTextCursorPosition().block.id);
      },
    }),
    [enabled, disabled, editor],
  );
  function close() {
    setAnchor(null);
    requestAnimationFrame(() => editor.focus());
  }
  function insert(service: ServiceDto) {
    if (disabled || !editor.isEditable || !anchor) return;
    const target = cryptoTickerInsertionAnchor(editor, anchor);
    if (!target) return close();
    editor.transact(() => {
      const block = { type: 'paidService' as const, props: { serviceId: service.id } };
      const inserted =
        target.type === 'paragraph' && !target.content.length && !target.children.length
          ? editor.updateBlock(target, block)
          : editor.insertBlocks([block], target, 'after')[0];
      const next = editor.insertBlocks([{ type: 'paragraph' }], inserted, 'after')[0];
      editor.setTextCursorPosition(next, 'start');
    });
    close();
  }
  return (
    <Context.Provider value={actions}>
      {children}
      {anchor && (
        <PaidServicePicker
          disabled={disabled}
          sessionViewerId={sessionViewerId}
          onSelect={insert}
          onClose={close}
        />
      )}
    </Context.Provider>
  );
}
