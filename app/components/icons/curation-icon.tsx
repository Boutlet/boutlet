import { Icon, type IconProps } from './icon';

/** BUI curation mark: a recommendation lifted above its supporting base. */
export function CurationIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m7 11 5-5 5 5M12 6v11M5 16v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3" />
      <path d="M4 6h2M18 6h2M12 2v1" />
    </Icon>
  );
}
