import { Icon, type IconProps } from './icon';

export function FlagIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 21V3M5 4h7l1.5 2H20l-2 4 2 4h-7l-1.5-2H5" />
    </Icon>
  );
}
