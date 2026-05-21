/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */

import { cn } from '~/lib/utils';

interface Props {
  text: string;
  onClick: () => void;
  className?: string;
}

export default function NotificationTextButton({ text, onClick, className }: Props) {
  return (
    <span
      className={cn(
        'cursor-pointer font-semibold text-foreground underline-offset-2 hover:underline',
        className,
      )}
      onClick={onClick}
    >
      {text}
    </span>
  );
}
