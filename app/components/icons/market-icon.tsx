import { Icon, type IconProps } from './icon';

export function MarketIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 10V7m0 12v-3M12 5V2m0 20v-4M19 5V2m0 13v-3" />
      <rect x="2.5" y="10" width="5" height="6" rx="1.5" />
      <rect x="9.5" y="5" width="5" height="13" rx="1.5" />
      <rect x="16.5" y="5" width="5" height="7" rx="1.5" />
    </Icon>
  );
}
