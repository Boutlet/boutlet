import { FiMoon, FiSun } from 'react-icons/fi';

import { Button } from '~/components-v2/ui/primitives/button';
import { Theme, useTheme } from '~/hooks/use-theme';

export function ThemeToggle() {
  const [theme, setTheme] = useTheme();

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="flex items-center rounded-[0.625rem] border border-border bg-surface-raised p-0.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.4),0_1px_2px_rgb(15_23_42/0.08)]"
    >
      <Button
        type="button"
        size="xs"
        tone="neutral"
        appearance={theme === Theme.light ? 'soft' : 'ghost'}
        aria-label="Use light theme"
        aria-pressed={theme === Theme.light}
        title="Light theme"
        className="size-7 rounded-[0.4375rem] px-0"
        onClick={() => setTheme(Theme.light)}
      >
        <FiSun aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="xs"
        tone="neutral"
        appearance={theme === Theme.dark ? 'soft' : 'ghost'}
        aria-label="Use dark theme"
        aria-pressed={theme === Theme.dark}
        title="Dark theme"
        className="size-7 rounded-[0.4375rem] px-0"
        onClick={() => setTheme(Theme.dark)}
      >
        <FiMoon aria-hidden="true" />
      </Button>
    </div>
  );
}
