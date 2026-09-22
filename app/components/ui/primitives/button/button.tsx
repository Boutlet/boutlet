import { Button as BaseButton } from '@base-ui/react/button';
import type { VariantProps } from 'tailwind-variants';

import { buttonVariants } from './button.variants';

export type ButtonProps = Omit<BaseButton.Props, 'className' | 'loading'> &
  VariantProps<typeof buttonVariants> & {
    className?: string;
    // Prevents interaction, preserves focus by default, and displays a centered progress indicator.
    loading?: boolean;
  };

export function Button({
  appearance,
  tone,
  size,
  iconOnly = false,
  loading = false,
  className,
  children,
  disabled,
  focusableWhenDisabled,
  ...props
}: ButtonProps) {
  const styles = buttonVariants({ appearance, tone, size, iconOnly, loading });

  return (
    <BaseButton
      {...props}
      data-slot="button"
      data-icon-only={iconOnly ? '' : undefined}
      data-loading={loading ? '' : undefined}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      focusableWhenDisabled={focusableWhenDisabled ?? loading}
      className={styles.base({ className })}
    >
      <span data-slot="button-content" className={styles.content()}>
        {children}
      </span>
      {loading && <ButtonSpinner className={styles.spinner()} />}
    </BaseButton>
  );
}

export function ButtonSpinner({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.24" />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
