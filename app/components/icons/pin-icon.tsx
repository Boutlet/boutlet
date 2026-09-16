import { Icon, type IconProps } from './icon';

export function PinIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m16 3 5 5-4 1-3 4 1 4-2 2-8-8 2-2 4 1 4-3 1-4Z" />
      <path d="m9 15-6 6" />
    </Icon>
  );
}
