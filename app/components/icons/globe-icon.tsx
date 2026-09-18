import { Icon, type IconProps } from './icon';

export function GlobeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="m5.7 5.6 2 1.4 1 2h2l1.3 2v2H9l-1.5-2H5l-1.8-1" />
      <path d="M11 3.1v2.4L13.5 8h3L18 5.3" />
      <path d="M20.9 10.5H18L15.5 13v3l-2 2v2.9M9 13l1.5 2.5v5.4" />
    </Icon>
  );
}
