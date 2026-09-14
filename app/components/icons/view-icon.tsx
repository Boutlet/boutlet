import { Icon, type IconProps } from './icon';

export function ViewIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2.5 12C4.5 7.7 7.7 5.5 12 5.5s7.5 2.2 9.5 6.5c-2 4.3-5.2 6.5-9.5 6.5S4.5 16.3 2.5 12Z" />
      <circle cx="12" cy="12" r="2.75" />
    </Icon>
  );
}
