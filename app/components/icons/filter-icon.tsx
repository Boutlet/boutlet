import { Icon, type IconProps } from './icon';

export function FilterIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 5.5h3m4 0h11M3 12h11m4 0h3M3 18.5h5m4 0h9" />
      <circle cx="8" cy="5.5" r="2" />
      <circle cx="16" cy="12" r="2" />
      <circle cx="10" cy="18.5" r="2" />
    </Icon>
  );
}
