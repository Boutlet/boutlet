/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */

import { useRenderMentions } from '~/hooks/use-render-mentions';
import { cn } from '~/lib/utils';

interface Props {
  text: string;
  onClick: () => void;
  className?: string;
}

export default function NotificationMentionedText({ text, onClick, className }: Props) {
  const content = useRenderMentions(text, {
    mentionClassName: 'font-semibold text-foreground/85',
  });

  return (
    <p
      className={cn(
        'cursor-pointer text-[14px] text-muted-foreground underline-offset-2 hover:underline',
        className,
      )}
      onClick={onClick}
    >
      {content}
    </p>
  );
}
