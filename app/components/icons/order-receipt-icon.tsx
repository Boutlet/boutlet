import { Icon, type IconProps } from './icon';

export function OrderReceiptIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 6.5a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3V21l-3.5-2-3.5 2-3.5-2L5 21Z" />
      <path d="M8.5 8h7M8.5 12h4.5" />
    </Icon>
  );
}
