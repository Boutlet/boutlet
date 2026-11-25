import { Icon, type IconProps } from './icon';

export function WorkHistoryIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.5 6h10M3.5 10.5H8M3.5 15h3" />
      <circle cx="15.5" cy="14.5" r="6" />
      <path d="M15.5 11.3v3.5l2.3 1.4" />
    </Icon>
  );
}
