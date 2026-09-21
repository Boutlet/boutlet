import { Icon, type IconProps } from './icon';

export function ExchangeLinkIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9.5 5.5H6A2.5 2.5 0 0 0 3.5 8v10A2.5 2.5 0 0 0 6 20.5h11a2.5 2.5 0 0 0 2.5-2.5v-4.5" />
      <path d="M9 14v-2.5a5 5 0 0 1 5-5h7" />
      <path d="m17 2.5 4 4-4 4" />
    </Icon>
  );
}
