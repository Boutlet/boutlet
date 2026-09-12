import { Icon, type IconProps } from './icon';

export function ChannelIcon(props: IconProps) {
  return (
    <Icon fill="currentColor" stroke="none" {...props}>
      <rect x="2.5" y="3.5" width="9" height="7.5" rx="2" />
      <rect x="4" y="13.5" width="7.5" height="7" rx="2" />
      <rect x="13.5" y="5.5" width="8" height="13" rx="2" />
    </Icon>
  );
}
