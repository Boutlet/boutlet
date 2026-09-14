import { Icon, type IconProps } from './icon';

export function ReactionIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12.75 3.03A8.5 8.5 0 1 0 20.47 10.75" />
      <circle cx="9.25" cy="9.5" r=".8" fill="currentColor" stroke="none" />
      <circle cx="14.75" cy="9.5" r=".8" fill="currentColor" stroke="none" />
      <path d="M8.75 13a3.75 3.75 0 0 0 6.5 0" />
      <path d="M16.05 5.25h4.4M18.25 3.05v4.4" />
    </Icon>
  );
}
