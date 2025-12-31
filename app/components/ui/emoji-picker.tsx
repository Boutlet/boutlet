import { EmojiPicker as BaseEmojiPicker } from 'frimousse';
import * as React from 'react';

import { cn } from '~/lib/utils';

function EmojiPicker({
  className,
  ...props
}: React.ComponentProps<typeof BaseEmojiPicker.Root>) {
  return (
    <BaseEmojiPicker.Root
      data-slot="emoji-picker"
      className={cn(
        'isolate flex h-80 w-fit flex-col rounded-md border bg-popover shadow-md',
        className,
      )}
      {...props}
    />
  );
}

function EmojiPickerSearch({
  className,
  disabled,
  wrapperClassName,
  ...props
}: React.ComponentProps<typeof BaseEmojiPicker.Search> & {
  wrapperClassName?: string;
}) {
  return (
    <div data-slot="emoji-picker-search-wrapper" className={cn('p-2', wrapperClassName)}>
      <BaseEmojiPicker.Search
        className={cn(
          'z-50 flex h-9 w-full min-w-0 rounded-md border bg-input px-3 py-1 text-base shadow-xs transition-[color,box-shadow,border-color] outline-none selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground hover:border-ring/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/50 data-disabled:pointer-events-none data-disabled:opacity-50 md:text-sm',
          className,
        )}
        data-disabled={disabled}
        disabled={disabled}
        {...props}
      />
    </div>
  );
}

function EmojiPickerContent({
  className,
  ...props
}: React.ComponentProps<typeof BaseEmojiPicker.Viewport>) {
  return (
    <BaseEmojiPicker.Viewport
      data-slot="emoji-picker-content"
      className={cn('relative flex-1 outline-hidden', className)}
      {...props}
    />
  );
}

function EmojiPickerLoading({
  className,
  ...props
}: React.ComponentProps<typeof BaseEmojiPicker.Loading>) {
  return (
    <BaseEmojiPicker.Loading
      data-slot="emoji-picker-loading"
      className={cn(
        'absolute inset-0 flex items-center justify-center text-sm text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}

function EmojiPickerEmpty({
  className,
  ...props
}: React.ComponentProps<typeof BaseEmojiPicker.Empty>) {
  return (
    <BaseEmojiPicker.Empty
      data-slot="emoji-picker-empty"
      className={cn(
        'absolute inset-0 flex items-center justify-center text-sm text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}

function EmojiPickerList({
  className,
  ...props
}: React.ComponentProps<typeof BaseEmojiPicker.List>) {
  return (
    <BaseEmojiPicker.List
      data-slot="emoji-picker-list"
      className={cn('pb-2 select-none', className)}
      components={{
        CategoryHeader: ({ category, ...props }) => (
          <div
            data-slot="emoji-picker-list-category-header"
            className="bg-popover px-3 pb-1.5 text-xs font-medium text-muted-foreground"
            {...props}
          >
            {category.label}
          </div>
        ),
        Row: ({ children, ...props }) => (
          <div
            data-slot="emoji-picker-list-row"
            className="scroll-my-1.5 px-1.5"
            {...props}
          >
            {children}
          </div>
        ),
        Emoji: ({ emoji, ...props }) => (
          <button
            data-slot="emoji-picker-list-emoji"
            className="flex size-8 items-center justify-center rounded-md text-lg data-active:bg-accent"
            {...props}
          >
            {emoji.emoji}
          </button>
        ),
      }}
      {...props}
    />
  );
}

function EmojiPickerSkinToneSelector({
  className,
  ...props
}: React.ComponentProps<typeof BaseEmojiPicker.SkinToneSelector>) {
  return (
    <BaseEmojiPicker.SkinToneSelector
      data-slot="emoji-picker-skin-tone-selector"
      className={cn(
        'mx-2 mb-1.5 size-8 rounded-md bg-popover text-lg hover:bg-accent',
        className,
      )}
      {...props}
    />
  );
}

export {
  EmojiPicker,
  EmojiPickerContent,
  EmojiPickerEmpty,
  EmojiPickerList,
  EmojiPickerLoading,
  EmojiPickerSearch,
  EmojiPickerSkinToneSelector,
};
