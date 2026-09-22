import { Icon, type IconProps } from './icon';

export function UsersIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M16.25 4.5a2.25 2.75 0 0 1 0.75 7M17.5 12A7 7.6 0 0 1 21.75 20v1" />
      <circle cx="9" cy="8" r="4" />
      <path d="M1 21v-1a8 8 0 0 1 16 0v1" />
    </Icon>
  );
}
