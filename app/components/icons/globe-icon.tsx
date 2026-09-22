import { Icon, type IconProps } from './icon';

export function GlobeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M6 5.3c2.1 1 2.8 2.9 3 5.2.1 2.2 1.8 2.8 3.5 2.1 1.2-.5.2-2.1 1.7-3.2 1.2-1 3.4-1 3.3-4.5" />
      <path d="M12.5 21c0-3.6.7-5.3 4-5.3h3.7" />
    </Icon>
  );
}
