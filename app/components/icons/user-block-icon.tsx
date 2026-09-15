import { Icon, type IconProps } from './icon';

export function UserBlockIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 9H4.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1H8l4.5 4V5L8 9Z" />
      <path d="m16.5 10 4 4m0-4-4 4" />
    </Icon>
  );
}
