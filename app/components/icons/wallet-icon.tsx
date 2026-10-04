import { Icon, type IconProps } from './icon';

export function WalletIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M20 8V6a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h14v10H6a3 3 0 0 1-3-3V7" />
      <path d="M20 12h-4a2 2 0 0 0 0 4h4" />
      <path d="M16 14h.01" />
    </Icon>
  );
}
