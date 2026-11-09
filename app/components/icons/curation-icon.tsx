import { Icon, type IconProps } from './icon';

/** BUI curation mark: two upward chevrons enclosed in a rounded square. */
export function CurationIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="3" width="18" height="18" rx="6.5" />
      <path d="m8 12 4-4 4 4m-8 4 4-4 4 4" />
    </Icon>
  );
}
