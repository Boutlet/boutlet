import { Icon, type IconProps } from './icon';

export function ListIcon(props: IconProps) {
  return (
    <Icon fill="currentColor" stroke="none" {...props}>
      <circle cx="4" cy="5" r="1.75" />
      <circle cx="4" cy="12" r="1.75" />
      <circle cx="4" cy="19" r="1.75" />
      <rect x="8" y="3.5" width="13.5" height="3" rx="1.5" />
      <rect x="8" y="10.5" width="13.5" height="3" rx="1.5" />
      <rect x="8" y="17.5" width="13.5" height="3" rx="1.5" />
    </Icon>
  );
}
