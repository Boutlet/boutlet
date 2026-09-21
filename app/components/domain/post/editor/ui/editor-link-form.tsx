import { LinkToolbarExtension } from '@boutlet/blocknote-core/extensions';
import { useExtension } from '@boutlet/blocknote-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import { useUiTranslation } from '~/lib/i18n';

import { normalizeEditorLink, useBoutletEditor } from './editor-controls';

export function EditorLinkForm({
  url = '',
  text = '',
  position,
  onClose,
}: {
  url?: string;
  text?: string;
  position: number;
  onClose: () => void;
}) {
  const ui = useUiTranslation();
  const editor = useBoutletEditor();
  const { editLink } = useExtension(LinkToolbarExtension);
  const [href, setHref] = useState(url);
  const [label, setLabel] = useState(text);
  const [error, setError] = useState('');
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);
  const apply = () => {
    const normalized = normalizeEditorLink(href);
    if (!normalized) {
      setError(ui('editor.pleaseEnterAValidLink_d4c8b'));
      return;
    }
    editLink(normalized, label.trim() || normalized, position);
    onClose();
    editor.focus();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      apply();
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      editor.focus();
    }
  };
  return (
    <div
      role="dialog"
      aria-label={ui('editor.editLink_205a1')}
      tabIndex={-1}
      className="flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-xl border border-border bg-surface-raised p-4 text-foreground shadow-lg"
    >
      <label htmlFor={`${id}-url`} className="text-sm font-medium">
        {ui('editor.linkUrl_75ca2')}
      </label>
      <Input
        id={`${id}-url`}
        ref={inputRef}
        onKeyDown={onKeyDown}
        value={href}
        onValueChange={setHref}
        placeholder="https://"
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <label htmlFor={`${id}-text`} className="text-sm font-medium">
        {ui('editor.displayText_e29fd')}
      </label>
      <Input
        id={`${id}-text`}
        value={label}
        onValueChange={setLabel}
        onKeyDown={onKeyDown}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger-text">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          appearance="ghost"
          tone="neutral"
          size="sm"
          onClick={() => {
            onClose();
            editor.focus();
          }}
        >
          {ui('editor.cancel_19b2d')}
        </Button>
        <Button size="sm" disabled={!href.trim()} onClick={apply}>
          {ui('editor.apply_e01dd')}
        </Button>
      </div>
    </div>
  );
}
