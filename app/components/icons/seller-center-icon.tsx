import { Icon, type IconProps } from './icon';

export function SellerCenterIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 9.5 5.5 4h13L21 9.5c0 3.5-4.5 4-6 .75-1.25 3.25-4.75 3.25-6 0-1.5 3.25-6 2.75-6-.75Z" />
      <path d="M4.5 12v6.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V12M8.5 20.5v-5h4v5" />
    </Icon>
  );
}
