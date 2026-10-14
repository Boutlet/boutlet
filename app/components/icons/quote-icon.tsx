import { Icon, type IconProps } from './icon';

/** A quoted voice inside the same rounded conversation outline as CommentIcon. */
export function QuoteIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.5 11.5a8.5 8.5 0 0 0 8.5 8.5c1.4 0 2.8-.3 4-.9l4.5 1.4-1.3-4.4A8.5 8.5 0 1 0 3.5 11.5Z" />
      <circle cx="8.75" cy="9.75" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="9.75" r="1.5" fill="currentColor" stroke="none" />
      <path d="M10.25 9.75c0 2.1-.8 3.5-2.3 4.25M16 9.75c0 2.1-.8 3.5-2.3 4.25" />
    </Icon>
  );
}
