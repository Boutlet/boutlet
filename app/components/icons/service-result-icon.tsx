import { Icon, type IconProps } from './icon';

export function ServiceResultIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 13V5.5a2 2 0 0 1 2-2h6.5L18 7v6M14 3.5V7h4M9.5 10.5h5" />
      <path d="M3.5 13h4l2 2.5h5l2-2.5h4v4.5a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3Z" />
    </Icon>
  );
}
