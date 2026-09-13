import { Icon, type IconProps } from './icon';

export function MasonryIcon(props: IconProps) {
  return (
    <Icon fill="currentColor" stroke="none" {...props}>
      <rect x="3" y="3" width="8" height="11" rx="1.5" />
      <rect x="3" y="16" width="8" height="5" rx="1.5" />
      <rect x="13" y="3" width="8" height="5" rx="1.5" />
      <rect x="13" y="10" width="8" height="11" rx="1.5" />
    </Icon>
  );
}
