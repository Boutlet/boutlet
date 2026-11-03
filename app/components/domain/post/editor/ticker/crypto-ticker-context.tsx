import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';

import { MarketIcon } from '~/components/icons/market-icon';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';

import { insertCryptoTicker } from '../blocks/crypto-ticker-editor-utils';
import type { PostEditorInstance } from '../schema/post-editor-schema';
import { CryptoTickerPicker } from './crypto-ticker-picker';

export type CryptoTickerEditorActions = {
  create: () => void;
  edit: (blockId: string) => void;
  disabled: boolean;
};
const CryptoTickerEditorContext = createContext<CryptoTickerEditorActions | null>(null);
export const useCryptoTickerEditor = () => useContext(CryptoTickerEditorContext);

export function CryptoTickerEditorProvider({
  editor,
  disabled = false,
  children,
}: {
  editor: PostEditorInstance;
  disabled?: boolean;
  children: ReactNode;
}) {
  const [session, setSession] = useState<{ blockId: string; editing: boolean } | null>(
    null,
  );
  const actions = useMemo<CryptoTickerEditorActions>(
    () => ({
      disabled,
      create: () => {
        if (disabled || !editor.isEditable) return;
        setSession({ blockId: editor.getTextCursorPosition().block.id, editing: false });
      },
      edit: (blockId) => {
        if (disabled || !editor.isEditable) return;
        setSession({ blockId, editing: true });
      },
    }),
    [disabled, editor],
  );
  const close = useCallback(() => {
    setSession(null);
    // Wait for the overlay's focus restoration before returning to the editor.
    requestAnimationFrame(() => editor.focus());
  }, [editor]);
  return (
    <CryptoTickerEditorContext.Provider value={actions}>
      {children}
      {session && (
        <CryptoTickerPicker
          disabled={disabled}
          onClose={close}
          onSelect={(identity) => {
            if (disabled || !editor.isEditable) return;
            if (session.editing) {
              const block = editor.getBlock(session.blockId);
              if (!block || block.type !== 'cryptoTicker') return close();
              editor.updateBlock(block, { props: identity });
            } else {
              insertCryptoTicker(editor, session.blockId, identity);
            }
            close();
          }}
        />
      )}
    </CryptoTickerEditorContext.Provider>
  );
}

export function EditorCryptoTickerButton() {
  const ticker = useCryptoTickerEditor();
  const ui = useUiTranslation();
  return (
    <Button
      appearance="ghost"
      tone="neutral"
      size="sm"
      disabled={!ticker || ticker.disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => ticker?.create()}
    >
      <MarketIcon aria-hidden="true" className="size-4" />
      {ui('cryptoTicker.toolbar')}
    </Button>
  );
}
