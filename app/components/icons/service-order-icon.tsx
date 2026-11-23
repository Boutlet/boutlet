import { Icon, type IconProps } from './icon';

export function ServiceOrderIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 7a3.5 3.5 0 0 1 3.5-3.5h7A3.5 3.5 0 0 1 19 7v13.5l-3.5-2-3.5 2-3.5-2-3.5 2Z" />
      <path d="M9 7.5a3 3 0 0 0 6 0M8.5 14H15" />
    </Icon>
  );
}
