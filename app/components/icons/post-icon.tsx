import { Icon, type IconProps } from './icon';

export function PostIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4.5 21V7a4 4 0 0 1 4-4h3a9 9 0 0 1 0 18Z" />
      <path d="M8.5 8H14M8.5 12H16M8.5 16h4" />
    </Icon>
  );
}
